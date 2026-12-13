import type { Transaction } from 'sequelize';

import type { OnboardingState } from '@alcovia/shared/api-types.ts';
import {
  checkAnswer,
  nextQuestion,
  pruneHiddenAnswers,
  visibleQuestions,
  type AnswerMap,
  type QuestionDefinition,
} from '@alcovia/shared/question-rules.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import { clock } from '#core/clock.ts';
import { badRequest, conflict, notFound } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import type { OnboardingQuestionModel } from '#models/OnboardingQuestion.ts';
import type { StudentModel } from '#models/Student.ts';
import { lockStudent } from '#modules/students/students.repository.ts';
import { moveStudentToStage } from '#modules/students/students.service.ts';

import {
  assignQuestionSet,
  deleteAnswers,
  findAnswersOfStudent,
  findPublishedSet,
  findQuestionsOfSet,
  findSetById,
  markOnboardingCompleted,
  saveAnswer,
  touchLastActive,
} from './onboarding-questions.repository.ts';

/**
 * Stage 4 — adaptive onboarding in the app (Eraser section 06).
 * The SERVER decides what to ask (A26): the app shows what it gets and the
 * server refuses answers to questions that are not currently shown. The rules
 * themselves are the pure functions in shared/src/question-rules.ts.
 */

type Question = OnboardingQuestionModel & QuestionDefinition;

/**
 * A27: a student keeps the question set that was published when they started,
 * even if an admin publishes a new version meanwhile.
 */
export async function assignPublishedQuestionSet(studentId: number, transaction: Transaction): Promise<void> {
  const published = await findPublishedSet(transaction);
  if (published) await assignQuestionSet(studentId, published.id, transaction);
}

async function loadAnswers(studentId: number, questions: Question[], transaction?: Transaction): Promise<AnswerMap> {
  const keyById = new Map(questions.map(question => [question.id, question.question_key]));
  const answers: AnswerMap = {};
  for (const row of await findAnswersOfStudent(studentId, transaction)) {
    const key = keyById.get(row.onboarding_question_id);
    if (key) answers[key] = row.answer_value;
  }
  return answers;
}

function describeState(
  student: StudentModel,
  version: number | null,
  questions: Question[],
  answers: AnswerMap,
  focusKey?: string
): OnboardingState {
  if (student.current_stage === STAGES.ACTIVE || student.onboarding_completed_at) {
    return {
      status: 'COMPLETED',
      question: null,
      progress: { answered: Object.keys(answers).length, total: Object.keys(answers).length },
      answered: visibleQuestions(questions, answers)
        .filter(question => answers[question.question_key] !== undefined)
        .map(question => ({
          key: question.question_key,
          text: question.question_text,
          answer: answers[question.question_key],
        })),
      questionSetVersion: version,
    };
  }
  const visible = visibleQuestions(questions, answers);
  const focused = focusKey ? visible.find(question => question.question_key === focusKey) : undefined;
  const next = focused ?? nextQuestion(questions, answers);
  return {
    status: 'IN_PROGRESS',
    question: next && {
      key: next.question_key,
      text: next.question_text,
      answerType: next.answer_type,
      options: next.answer_options,
      currentAnswer: answers[next.question_key] ?? null,
    },
    progress: {
      answered: visible.filter(question => answers[question.question_key] !== undefined).length,
      total: visible.length,
    },
    answered: visible
      .filter(question => answers[question.question_key] !== undefined)
      .map(question => ({
        key: question.question_key,
        text: question.question_text,
        answer: answers[question.question_key],
      })),
    questionSetVersion: version,
  };
}

const notAvailable = (version: number | null): OnboardingState => ({
  status: 'NOT_AVAILABLE',
  question: null,
  progress: { answered: 0, total: 0 },
  answered: [],
  questionSetVersion: version,
});

async function loadStudentQuestions(student: StudentModel, transaction?: Transaction) {
  if (!student.onboarding_question_set_id) return { version: null, questions: [] as Question[] };
  const set = await findSetById(student.onboarding_question_set_id, transaction);
  const questions = (await findQuestionsOfSet(student.onboarding_question_set_id, transaction)) as Question[];
  return { version: set?.version_number ?? null, questions };
}

/** GET — where the student is. `focusKey` = "show me this earlier question again" (going back). */
export async function getOnboardingState(studentId: number, focusKey?: string): Promise<OnboardingState> {
  return sequelize.transaction(async t => {
    const student = await lockStudent(studentId, t);
    if (!student) throw notFound('Account not found');
    await touchLastActive(studentId, clock.now(), t);
    if (student.current_stage === STAGES.IN_APP_ONBOARDING && !student.onboarding_question_set_id) {
      await assignPublishedQuestionSet(studentId, t);
      await student.reload({ transaction: t });
    }
    const { version, questions } = await loadStudentQuestions(student, t);
    if (student.current_stage !== STAGES.IN_APP_ONBOARDING && student.current_stage !== STAGES.ACTIVE)
      return notAvailable(version);
    return describeState(student, version, questions, await loadAnswers(studentId, questions, t), focusKey);
  });
}

/**
 * POST an answer. In one transaction (student row locked):
 *  - the question must be shown right now, and be the next one or one already
 *    answered (changing an earlier answer is allowed; skipping ahead is not);
 *  - the value must fit the question (checkAnswer);
 *  - answers that a change makes irrelevant are deleted (A29);
 *  - no next question → onboarding_completed_at + move to ACTIVE.
 */
export async function submitOnboardingAnswer(
  studentId: number,
  questionKey: string,
  rawValue: unknown
): Promise<OnboardingState> {
  return sequelize.transaction(async t => {
    const student = await lockStudent(studentId, t);
    if (!student) throw notFound('Account not found');
    const now = clock.now();
    await touchLastActive(studentId, now, t);
    if (student.current_stage === STAGES.ACTIVE) throw conflict('Onboarding is already complete.');
    if (student.current_stage !== STAGES.IN_APP_ONBOARDING) throw conflict('Onboarding questions are not open yet.');
    if (!student.onboarding_question_set_id) {
      await assignPublishedQuestionSet(studentId, t);
      await student.reload({ transaction: t });
    }

    const { version, questions } = await loadStudentQuestions(student, t);
    const answers = await loadAnswers(studentId, questions, t);
    const question = questions.find(item => item.question_key === questionKey);
    if (!question) throw badRequest('Unknown question');

    const isShown = visibleQuestions(questions, answers).some(item => item.question_key === questionKey);
    const isNext = nextQuestion(questions, answers)?.question_key === questionKey;
    if (!isShown || (!isNext && answers[questionKey] === undefined)) {
      throw conflict('That question is not open right now.', {
        next: nextQuestion(questions, answers)?.question_key ?? null,
      });
    }

    const checked = checkAnswer(question, rawValue);
    if (!checked.ok) throw badRequest(checked.error, [{ field: 'value', message: checked.error }]);
    await saveAnswer({ studentId, questionId: question.id, value: checked.value }, t);

    const { answers: kept, droppedKeys } = pruneHiddenAnswers(questions, { ...answers, [questionKey]: checked.value });
    if (droppedKeys.length > 0) {
      const idByKey = new Map(questions.map(item => [item.question_key, item.id]));
      await deleteAnswers(
        studentId,
        droppedKeys.map(key => idByKey.get(key)!),
        t
      );
      logger.info('onboarding.answers_dropped', { studentId, droppedKeys });
    }

    if (nextQuestion(questions, kept) === null) {
      await markOnboardingCompleted(studentId, now, t);
      await moveStudentToStage(
        {
          studentId,
          expectedFromStage: STAGES.IN_APP_ONBOARDING,
          toStage: STAGES.ACTIVE,
          reason: 'Finished the in-app onboarding questions',
        },
        t
      );
      await student.reload({ transaction: t });
      logger.info('onboarding.completed', { studentId });
    }
    return describeState(student, version, questions, kept);
  });
}

/** For the admin panel: a student's answers with the question text. */
export async function getStudentOnboardingAnswers(student: StudentModel) {
  const { version, questions } = await loadStudentQuestions(student);
  const answers = await loadAnswers(student.id, questions);
  return {
    questionSetVersion: version,
    answers: questions
      .filter(question => answers[question.question_key] !== undefined)
      .map(question => ({
        key: question.question_key,
        text: question.question_text,
        answer: answers[question.question_key],
      })),
  };
}
