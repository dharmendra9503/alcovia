import type { Transaction } from 'sequelize';

import { ANSWER_TYPES, QUESTION_SET_STATUSES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { OnboardingQuestion, OnboardingQuestionSet } from '#models/index.ts';

/** The example tree from Eraser section 06, published as version 1. */
const questions = [
  {
    question_key: 'grade',
    question_text: 'Which class are you in?',
    answer_type: ANSWER_TYPES.SINGLE_CHOICE,
    answer_options: ['8', '9', '10', '11', '12'],
    show_if_rule: null,
  },
  {
    question_key: 'preparing_for_exam',
    question_text: 'Are you preparing for a competitive exam?',
    answer_type: ANSWER_TYPES.SINGLE_CHOICE,
    answer_options: ['Yes', 'No'],
    show_if_rule: null,
  },
  {
    question_key: 'which_exam',
    question_text: 'Which exam are you preparing for?',
    answer_type: ANSWER_TYPES.SINGLE_CHOICE,
    answer_options: ['JEE', 'NEET', 'Olympiad', 'Other'],
    show_if_rule: { all: [{ question: 'preparing_for_exam', op: 'equals', value: 'Yes' }] },
  },
  {
    question_key: 'exam_target_year',
    question_text: 'Which year is your exam?',
    answer_type: ANSWER_TYPES.NUMBER,
    answer_options: null,
    show_if_rule: { all: [{ question: 'preparing_for_exam', op: 'equals', value: 'Yes' }] },
  },
  {
    question_key: 'main_interest',
    question_text: 'What do you enjoy most?',
    answer_type: ANSWER_TYPES.SINGLE_CHOICE,
    answer_options: ['Science', 'Coding', 'Business', 'Arts', 'Sports'],
    show_if_rule: null,
  },
  {
    question_key: 'business_idea',
    question_text: 'Do you already have a business idea? Tell us about it.',
    answer_type: ANSWER_TYPES.TEXT,
    answer_options: null,
    show_if_rule: { all: [{ question: 'main_interest', op: 'equals', value: 'Business' }] },
  },
];

export async function seed(transaction: Transaction): Promise<string> {
  const existing = await OnboardingQuestionSet.findOne({ where: { version_number: 1 }, transaction });
  if (existing) return 'onboarding_question_sets: 0 created';

  const set = await OnboardingQuestionSet.create(
    {
      name: 'Student onboarding – v1',
      version_number: 1,
      status: QUESTION_SET_STATUSES.PUBLISHED,
      published_at: clock.realNow(),
    },
    { transaction }
  );
  await OnboardingQuestion.bulkCreate(
    questions.map((question, index) => ({
      ...question,
      onboarding_question_set_id: set.id,
      display_order: index + 1,
    })),
    { transaction }
  );
  return `onboarding_question_sets: 1 created (${questions.length} questions)`;
}
