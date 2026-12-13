import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { AnswerType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** A question plus its show_if_rule (NULL = always shown). Rules refer to other questions by question_key. */
export interface OnboardingQuestionModel extends Model<
  InferAttributes<OnboardingQuestionModel>,
  InferCreationAttributes<OnboardingQuestionModel>
> {
  id: CreationOptional<number>;
  onboarding_question_set_id: number;
  question_key: string;
  question_text: string;
  answer_type: AnswerType;
  answer_options: string[] | null;
  show_if_rule: Record<string, unknown> | null;
  display_order: number;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const OnboardingQuestion = sequelize.define<OnboardingQuestionModel>('onboarding_questions', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  onboarding_question_set_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  question_key: { type: DataTypes.STRING(60), allowNull: false },
  question_text: { type: DataTypes.STRING(500), allowNull: false },
  answer_type: { type: DataTypes.STRING(20), allowNull: false },
  answer_options: { type: DataTypes.JSON, allowNull: true },
  show_if_rule: { type: DataTypes.JSON, allowNull: true },
  display_order: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default OnboardingQuestion;
