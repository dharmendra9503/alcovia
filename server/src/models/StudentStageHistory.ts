import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';

import sequelize from '#database/index.ts';

/** Timeline of every stage change. Append-only: rows are never updated (no updated_at). */
export interface StudentStageHistoryModel extends Model<
  InferAttributes<StudentStageHistoryModel>,
  InferCreationAttributes<StudentStageHistoryModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  from_stage: Stage | null;
  to_stage: Stage;
  change_reason: string;
  changed_by_staff_id: number | null;
  created_at: CreationOptional<Date>;
}

const StudentStageHistory = sequelize.define<StudentStageHistoryModel>(
  'student_stage_history',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    from_stage: { type: DataTypes.STRING(40), allowNull: true },
    to_stage: { type: DataTypes.STRING(40), allowNull: false },
    change_reason: { type: DataTypes.STRING(255), allowNull: false },
    changed_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    created_at: DataTypes.DATE,
  },
  { updatedAt: false }
);

export default StudentStageHistory;
