import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** One answer per question per student. JSON because it can be a string, a list or a number. */
export interface OnboardingAnswerModel extends Model<
  InferAttributes<OnboardingAnswerModel>,
  InferCreationAttributes<OnboardingAnswerModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  onboarding_question_id: number;
  answer_value: string | number | string[];
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const OnboardingAnswer = sequelize.define<OnboardingAnswerModel>('onboarding_answers', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  onboarding_question_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  answer_value: { type: DataTypes.JSON, allowNull: false },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default OnboardingAnswer;
