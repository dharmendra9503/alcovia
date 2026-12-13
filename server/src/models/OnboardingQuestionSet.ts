import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { QuestionSetStatus } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** One version of the in-app question tree. Only one is PUBLISHED at a time. */
export interface OnboardingQuestionSetModel extends Model<
  InferAttributes<OnboardingQuestionSetModel>,
  InferCreationAttributes<OnboardingQuestionSetModel>
> {
  id: CreationOptional<number>;
  name: string;
  version_number: number;
  status: CreationOptional<QuestionSetStatus>;
  published_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const OnboardingQuestionSet = sequelize.define<OnboardingQuestionSetModel>('onboarding_question_sets', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  version_number: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'DRAFT' },
  published_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default OnboardingQuestionSet;
