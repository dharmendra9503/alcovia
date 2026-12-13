import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';
import type { EscalationReason, EscalationStatus } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** A task for the CRO when automation can't fix something alone. One OPEN per student per reason. */
export interface CroEscalationModel extends Model<
  InferAttributes<CroEscalationModel>,
  InferCreationAttributes<CroEscalationModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  assigned_cro_id: number | null;
  resolved_by_staff_id: CreationOptional<number | null>;
  stage_at_escalation: Stage;
  escalation_reason: EscalationReason;
  escalation_context: Record<string, unknown>;
  status: CreationOptional<EscalationStatus>;
  resolution_note: CreationOptional<string | null>;
  resolved_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const CroEscalation = sequelize.define<CroEscalationModel>('cro_escalations', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  assigned_cro_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  resolved_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  stage_at_escalation: { type: DataTypes.STRING(40), allowNull: false },
  escalation_reason: { type: DataTypes.STRING(40), allowNull: false },
  escalation_context: { type: DataTypes.JSON, allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'OPEN' },
  resolution_note: { type: DataTypes.TEXT, allowNull: true },
  resolved_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default CroEscalation;
