import { QueryTypes } from 'sequelize';

import type {
  QuestionSetDetailResponse,
  QuestionSetSummary,
  SaveQuestionSetRequest,
} from '@alcovia/shared/api-types.ts';
import { validateQuestionSet, type QuestionDefinition, type RuleGroup } from '@alcovia/shared/question-rules.ts';
import { AUDIT_ACTION_TYPES, QUESTION_SET_STATUSES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { badRequest, conflict, notFound } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { OnboardingQuestion, OnboardingQuestionSet, StaffAuditLog } from '#models/index.ts';
import type { OnboardingQuestionSetModel } from '#models/OnboardingQuestionSet.ts';

import { findQuestionsOfSet } from './onboarding-questions.repository.ts';

/**
 * Admins change the onboarding questions without a deploy (brief: "editable
 * from the admin panel"). Versioned, never edited in place (A27):
 *   PUBLISHED  the live set; never changed (students' answers point at its questions)
 *   DRAFT      an editable copy; one at a time
 *   ARCHIVED   an older published set; students who started on it keep it (A28)
 * Publishing checks the draft with the SAME validateQuestionSet the engine relies on.
 */

interface SetRow {
  id: number;
  name: string;
  version_number: number;
  status: QuestionSetSummary['status'];
  published_at: Date | null;
  question_count: number;
  student_count: number;
}

async function listSetRows(setId?: number): Promise<SetRow[]> {
  return sequelize.query<SetRow>(
    `SELECT qs.id, qs.name, qs.version_number, qs.status, qs.published_at,
            (SELECT COUNT(*) FROM onboarding_questions q WHERE q.onboarding_question_set_id = qs.id) AS question_count,
            (SELECT COUNT(*) FROM students s WHERE s.onboarding_question_set_id = qs.id) AS student_count
       FROM onboarding_question_sets qs
      WHERE (:setId IS NULL OR qs.id = :setId)
      ORDER BY qs.version_number DESC`,
    { replacements: { setId: setId ?? null }, type: QueryTypes.SELECT }
  );
}

const toSummary = (row: SetRow): QuestionSetSummary => ({
  id: row.id,
  name: row.name,
  versionNumber: row.version_number,
  status: row.status,
  publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  questionCount: Number(row.question_count),
  studentCount: Number(row.student_count),
});

export async function listQuestionSets(): Promise<QuestionSetSummary[]> {
  return (await listSetRows()).map(toSummary);
}

export async function getQuestionSet(setId: number): Promise<QuestionSetDetailResponse> {
  const [row] = await listSetRows(setId);
  if (!row) throw notFound('Question set not found');
  const questions: QuestionDefinition[] = (await findQuestionsOfSet(setId)).map(question => ({
    question_key: question.question_key,
    question_text: question.question_text,
    answer_type: question.answer_type,
    answer_options: question.answer_options,
    show_if_rule: question.show_if_rule as RuleGroup | null,
    display_order: question.display_order,
  }));
  return { set: toSummary(row), questions, problems: validateQuestionSet(questions) };
}

/** A new draft copied from the live set — or the existing draft (only one at a time). */
export async function createDraft(staffId: number): Promise<QuestionSetDetailResponse> {
  const id = await sequelize.transaction(async t => {
    const existing = await OnboardingQuestionSet.findOne({
      where: { status: QUESTION_SET_STATUSES.DRAFT },
      transaction: t,
    });
    if (existing) return existing.id;
    const latest = (await OnboardingQuestionSet.findOne({
      order: [['version_number', 'DESC']],
      lock: t.LOCK.UPDATE,
      transaction: t,
    })) as OnboardingQuestionSetModel | null;
    const source = await OnboardingQuestionSet.findOne({
      where: { status: QUESTION_SET_STATUSES.PUBLISHED },
      transaction: t,
    });
    const version = (latest?.version_number ?? 0) + 1;
    const draft = await OnboardingQuestionSet.create(
      { name: `Student onboarding – v${version}`, version_number: version, status: QUESTION_SET_STATUSES.DRAFT },
      { transaction: t }
    );
    if (source) {
      const questions = await findQuestionsOfSet(source.id, t);
      await OnboardingQuestion.bulkCreate(
        questions.map(question => ({
          onboarding_question_set_id: draft.id,
          question_key: question.question_key,
          question_text: question.question_text,
          answer_type: question.answer_type,
          answer_options: question.answer_options,
          show_if_rule: question.show_if_rule,
          display_order: question.display_order,
        })),
        { transaction: t }
      );
    }
    logger.info('question_set.draft_created', { setId: draft.id, version, staffId });
    return draft.id;
  });
  return getQuestionSet(id);
}

async function lockDraft(setId: number, transaction: import('sequelize').Transaction) {
  const set = await OnboardingQuestionSet.findByPk(setId, { lock: transaction.LOCK.UPDATE, transaction });
  if (!set) throw notFound('Question set not found');
  if (set.status !== QUESTION_SET_STATUSES.DRAFT) {
    throw conflict('Only a draft can be changed. Published sets are never edited — create a draft instead.');
  }
  return set;
}

/**
 * Saves a draft (replaces its questions). Saving with problems is allowed — a
 * draft can be half-done — but publishing is not.
 */
export async function saveDraft(setId: number, input: SaveQuestionSetRequest): Promise<QuestionSetDetailResponse> {
  await sequelize.transaction(async t => {
    await lockDraft(setId, t);
    await OnboardingQuestionSet.update({ name: input.name.trim() }, { where: { id: setId }, transaction: t });
    await OnboardingQuestion.destroy({ where: { onboarding_question_set_id: setId }, transaction: t });
    await OnboardingQuestion.bulkCreate(
      input.questions.map((question, index) => ({
        onboarding_question_set_id: setId,
        question_key: question.question_key.trim(),
        question_text: question.question_text.trim(),
        answer_type: question.answer_type,
        answer_options:
          question.answer_type === 'SINGLE_CHOICE' || question.answer_type === 'MULTI_CHOICE'
            ? (question.answer_options ?? []).map(option => option.trim()).filter(Boolean)
            : null,
        show_if_rule: (question.show_if_rule ?? null) as Record<string, unknown> | null,
        display_order: index + 1,
      })),
      { transaction: t }
    );
  });
  return getQuestionSet(setId);
}

/**
 * Publish: blocked while validateQuestionSet finds problems (A30). The old
 * published set becomes ARCHIVED; students already on it keep it (A28); new
 * students get this one at first login. Recorded in the staff audit log.
 */
export async function publishDraft(setId: number, staffId: number): Promise<QuestionSetDetailResponse> {
  const current = await getQuestionSet(setId);
  if (current.problems.length > 0) throw badRequest('Fix these problems before publishing', current.problems);

  await sequelize.transaction(async t => {
    const draft = await lockDraft(setId, t);
    const previous = await OnboardingQuestionSet.findOne({
      where: { status: QUESTION_SET_STATUSES.PUBLISHED },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });
    if (previous) await previous.update({ status: QUESTION_SET_STATUSES.ARCHIVED }, { transaction: t });
    await draft.update({ status: QUESTION_SET_STATUSES.PUBLISHED, published_at: clock.now() }, { transaction: t });
    await StaffAuditLog.create(
      {
        performed_by_staff_id: staffId,
        student_id: null,
        action_type: AUDIT_ACTION_TYPES.PUBLISH_QUESTION_SET,
        action_details: {
          publishedSetId: setId,
          version: draft.version_number,
          archivedSetId: previous?.id ?? null,
          questionCount: current.questions.length,
        },
      },
      { transaction: t }
    );
  });
  logger.info('question_set.published', { setId, staffId });
  return getQuestionSet(setId);
}

export async function deleteDraft(setId: number): Promise<void> {
  await sequelize.transaction(async t => {
    const draft = await lockDraft(setId, t);
    await OnboardingQuestion.destroy({ where: { onboarding_question_set_id: setId }, transaction: t });
    await draft.destroy({ transaction: t });
  });
}
