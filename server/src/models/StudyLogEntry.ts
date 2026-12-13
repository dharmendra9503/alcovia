import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** One line of a day's study log: one subject, its topic and minutes. */
export interface StudyLogEntryModel extends Model<
  InferAttributes<StudyLogEntryModel>,
  InferCreationAttributes<StudyLogEntryModel>
> {
  id: CreationOptional<number>;
  study_log_id: number;
  study_subject_id: number;
  topic: string;
  minutes_spent: number;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const StudyLogEntry = sequelize.define<StudyLogEntryModel>('study_log_entries', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  study_log_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  study_subject_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  topic: { type: DataTypes.STRING(255), allowNull: false },
  minutes_spent: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default StudyLogEntry;
