import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { EnrollmentProcessingStatus } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/**
 * Every "start onboarding" event (payment or trial).
 * UNIQUE (enrollment_source_id, source_reference_id) makes duplicates impossible.
 */
export interface EnrollmentEventModel extends Model<
  InferAttributes<EnrollmentEventModel>,
  InferCreationAttributes<EnrollmentEventModel>
> {
  id: CreationOptional<number>;
  enrollment_source_id: number;
  source_reference_id: string;
  student_id: CreationOptional<number | null>;
  granted_by_staff_id: number | null;
  raw_payload: Record<string, unknown>;
  processing_status: CreationOptional<EnrollmentProcessingStatus>;
  processing_error: CreationOptional<string | null>;
  processed_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const EnrollmentEvent = sequelize.define<EnrollmentEventModel>('enrollment_events', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  enrollment_source_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  source_reference_id: { type: DataTypes.STRING(100), allowNull: false },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  granted_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  raw_payload: { type: DataTypes.JSON, allowNull: false },
  processing_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'RECEIVED' },
  processing_error: { type: DataTypes.TEXT, allowNull: true },
  processed_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default EnrollmentEvent;
