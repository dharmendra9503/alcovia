import { UniqueConstraintError, type Transaction } from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';
import { JOB_STATUSES } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import { ScheduledJob } from '#models/index.ts';

import type { JobSpec } from './job-spec.ts';

/**
 * Adds jobs. A job whose dedupe_key already exists is skipped — the UNIQUE key
 * makes "schedule this" safe to repeat (golden rule 6). Returns how many were new.
 *
 * In MySQL a duplicate-key error fails only that one INSERT, not the whole
 * transaction, so catching it here is safe.
 */
export async function scheduleJobs(specs: JobSpec[], transaction: Transaction): Promise<number> {
  let created = 0;
  for (const spec of specs) {
    try {
      await ScheduledJob.create(
        {
          job_type: spec.jobType,
          dedupe_key: spec.dedupeKey,
          run_at: spec.runAt,
          student_id: spec.studentId,
          expected_student_stage: spec.expectedStudentStage,
          job_payload: spec.payload ?? null,
        },
        { transaction }
      );
      created += 1;
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error;
    }
  }
  return created;
}

/** When a student leaves a stage, its waiting jobs are no longer needed. Returns how many were cancelled. */
export async function cancelPendingJobsForStage(
  studentId: number,
  stage: Stage,
  transaction: Transaction
): Promise<number> {
  const [result] = await sequelize.query(
    `UPDATE scheduled_jobs
        SET status = :cancelled, last_error = :reason, updated_at = UTC_TIMESTAMP()
      WHERE student_id = :studentId
        AND status = :pending
        AND expected_student_stage = :stage`,
    {
      replacements: {
        cancelled: JOB_STATUSES.CANCELLED,
        pending: JOB_STATUSES.PENDING,
        reason: `Student left stage ${stage}`,
        studentId,
        stage,
      },
      transaction,
    }
  );
  return (result as { affectedRows?: number }).affectedRows ?? 0;
}
