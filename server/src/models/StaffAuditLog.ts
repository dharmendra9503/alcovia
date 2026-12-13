import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { AuditActionType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** Permanent record of every staff action. Append-only: never updated or deleted. */
export interface StaffAuditLogModel extends Model<
  InferAttributes<StaffAuditLogModel>,
  InferCreationAttributes<StaffAuditLogModel>
> {
  id: CreationOptional<number>;
  performed_by_staff_id: number | null;
  student_id: number | null;
  action_type: AuditActionType;
  action_details: Record<string, unknown>;
  created_at: CreationOptional<Date>;
}

const StaffAuditLog = sequelize.define<StaffAuditLogModel>(
  'staff_audit_log',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    performed_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    action_type: { type: DataTypes.STRING(40), allowNull: false },
    action_details: { type: DataTypes.JSON, allowNull: false },
    created_at: DataTypes.DATE,
  },
  { updatedAt: false }
);

export default StaffAuditLog;
