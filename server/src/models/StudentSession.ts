import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { AttendanceStatus, SessionType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** A class or 1:1 mentor session and whether the student attended. CANCELLED never triggers a missed alert. */
export interface StudentSessionModel extends Model<
  InferAttributes<StudentSessionModel>,
  InferCreationAttributes<StudentSessionModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  conducted_by_staff_id: number | null;
  session_type: SessionType;
  scheduled_at: Date;
  ends_at: Date;
  attendance_status: CreationOptional<AttendanceStatus>;
  attendance_marked_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const StudentSession = sequelize.define<StudentSessionModel>('student_sessions', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  conducted_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  session_type: { type: DataTypes.STRING(20), allowNull: false },
  scheduled_at: { type: DataTypes.DATE, allowNull: false },
  ends_at: { type: DataTypes.DATE, allowNull: false },
  attendance_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'SCHEDULED' },
  attendance_marked_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default StudentSession;
