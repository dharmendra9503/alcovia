import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** What the parent filled in. One per student, one per link. */
export interface ParentFormSubmissionModel extends Model<
  InferAttributes<ParentFormSubmissionModel>,
  InferCreationAttributes<ParentFormSubmissionModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  parent_form_link_id: number;
  form_answers: Record<string, unknown>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const ParentFormSubmission = sequelize.define<ParentFormSubmissionModel>('parent_form_submissions', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  parent_form_link_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  form_answers: { type: DataTypes.JSON, allowNull: false },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default ParentFormSubmission;
