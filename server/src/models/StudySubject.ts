import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Subjects students can log study time for (lookup table, the list grows). */
export interface StudySubjectModel extends Model<
  InferAttributes<StudySubjectModel>,
  InferCreationAttributes<StudySubjectModel>
> {
  id: CreationOptional<number>;
  name: string;
  is_active: CreationOptional<boolean>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const StudySubject = sequelize.define<StudySubjectModel>('study_subjects', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default StudySubject;
