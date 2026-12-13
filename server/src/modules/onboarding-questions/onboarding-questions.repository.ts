import type { Transaction } from 'sequelize';

import { QUESTION_SET_STATUSES } from '@alcovia/shared/statuses.ts';

import { OnboardingAnswer, OnboardingQuestion, OnboardingQuestionSet, Student } from '#models/index.ts';

/** Database access for question sets, questions and answers. */

export function findPublishedSet(transaction?: Transaction) {
  return OnboardingQuestionSet.findOne({
    where: { status: QUESTION_SET_STATUSES.PUBLISHED },
    order: [['version_number', 'DESC']],
    transaction,
  });
}

export function findSetById(setId: number, transaction?: Transaction) {
  return OnboardingQuestionSet.findByPk(setId, { transaction });
}

export function findQuestionsOfSet(setId: number, transaction?: Transaction) {
  return OnboardingQuestion.findAll({
    where: { onboarding_question_set_id: setId },
    order: [['display_order', 'ASC']],
    transaction,
  });
}

export async function assignQuestionSet(studentId: number, setId: number, transaction: Transaction) {
  await Student.update(
    { onboarding_question_set_id: setId },
    { where: { id: studentId, onboarding_question_set_id: null }, transaction }
  );
}

export function findAnswersOfStudent(studentId: number, transaction?: Transaction) {
  return OnboardingAnswer.findAll({ where: { student_id: studentId }, transaction });
}

/** One answer per student and question (UNIQUE): a changed answer replaces the old one. */
export async function saveAnswer(
  values: { studentId: number; questionId: number; value: string | number | string[] },
  transaction: Transaction
) {
  await OnboardingAnswer.upsert(
    { student_id: values.studentId, onboarding_question_id: values.questionId, answer_value: values.value },
    { transaction, conflictFields: ['student_id', 'onboarding_question_id'] }
  );
}

export async function deleteAnswers(studentId: number, questionIds: number[], transaction: Transaction) {
  if (questionIds.length === 0) return;
  await OnboardingAnswer.destroy({
    where: { student_id: studentId, onboarding_question_id: questionIds },
    transaction,
  });
}

export async function markOnboardingCompleted(studentId: number, at: Date, transaction: Transaction) {
  await Student.update({ onboarding_completed_at: at }, { where: { id: studentId }, transaction });
}

export async function touchLastActive(studentId: number, at: Date, transaction?: Transaction) {
  await Student.update({ last_active_at: at }, { where: { id: studentId }, transaction });
}
