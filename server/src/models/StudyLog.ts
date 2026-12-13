import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** One row per student per IST day with a submitted study log. `log_date` is 'YYYY-MM-DD' in IST. */
export interface StudyLogModel extends Model<InferAttributes<StudyLogModel>, InferCreationAttributes<StudyLogModel>> {
  id: CreationOptional<number>;
  student_id: number;
  log_date: string;
  reflection_note: string | null;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const StudyLog = sequelize.define<StudyLogModel>('study_logs', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  log_date: { type: DataTypes.DATEONLY, allowNull: false },
  reflection_note: { type: DataTypes.TEXT, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default StudyLog;
