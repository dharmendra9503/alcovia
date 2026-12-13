import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';
import type { JobStatus, JobType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/**
 * The worker's to-do list. Claimed with raw SQL (`FOR UPDATE SKIP LOCKED`)
 * in modules/scheduler — never pick jobs up with a plain findAll().
 */
export interface ScheduledJobModel extends Model<
  InferAttributes<ScheduledJobModel>,
  InferCreationAttributes<ScheduledJobModel>
> {
  id: CreationOptional<number>;
  student_id: number | null;
  job_type: JobType;
  expected_student_stage: Stage | null;
  dedupe_key: string;
  run_at: Date;
  status: CreationOptional<JobStatus>;
  attempt_count: CreationOptional<number>;
  max_attempts: CreationOptional<number>;
  locked_until: CreationOptional<Date | null>;
  locked_by_worker_id: CreationOptional<string | null>;
  job_payload: CreationOptional<Record<string, unknown> | null>;
  last_error: CreationOptional<string | null>;
  completed_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const ScheduledJob = sequelize.define<ScheduledJobModel>('scheduled_jobs', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  job_type: { type: DataTypes.STRING(40), allowNull: false },
  expected_student_stage: { type: DataTypes.STRING(40), allowNull: true },
  dedupe_key: { type: DataTypes.STRING(191), allowNull: false, unique: true },
  run_at: { type: DataTypes.DATE, allowNull: false },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'PENDING' },
  attempt_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  max_attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 3 },
  locked_until: { type: DataTypes.DATE, allowNull: true },
  locked_by_worker_id: { type: DataTypes.STRING(100), allowNull: true },
  job_payload: { type: DataTypes.JSON, allowNull: true },
  last_error: { type: DataTypes.TEXT, allowNull: true },
  completed_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default ScheduledJob;
