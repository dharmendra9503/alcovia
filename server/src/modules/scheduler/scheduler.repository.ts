import { Op, QueryTypes, Transaction, UniqueConstraintError } from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';
import { JOB_STATUSES, JOB_TYPES, type JobType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import { sqlUtc } from '#database/sql.ts';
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

/**
 * Cancel waiting jobs of these types that are set later than `after`.
 * Used when the demo clock is reset: recurring jobs planned while time was
 * fast-forwarded would otherwise wait days in the future.
 */
export async function cancelPendingJobsAfter(jobTypes: JobType[], after: Date, reason: string): Promise<number> {
  const [count] = await ScheduledJob.update(
    { status: JOB_STATUSES.CANCELLED, last_error: reason },
    { where: { status: JOB_STATUSES.PENDING, job_type: jobTypes, run_at: { [Op.gt]: after } } }
  );
  return count;
}

/**
 * Free the dedupe keys of finished jobs of these types set later than `after`
 * (the demo clock was reset: those runs happened in a future that hasn't come
 * yet). A daily check is keyed by date; without this, every date that already
 * ran while fast-forwarded could never be planned again. The old row stays,
 * its key gets a suffix.
 */
export async function releaseDedupeKeysAfter(jobTypes: JobType[], after: Date): Promise<number> {
  const [result] = await sequelize.query(
    `UPDATE scheduled_jobs
        SET dedupe_key = LEFT(CONCAT(dedupe_key, ':released:', id), 191), updated_at = UTC_TIMESTAMP()
      WHERE job_type IN (:jobTypes)
        AND status <> :pending
        AND run_at > :after
        AND dedupe_key NOT LIKE '%:released:%'`,
    { replacements: { jobTypes, pending: JOB_STATUSES.PENDING, after: sqlUtc(after) } }
  );
  return (result as { affectedRows?: number }).affectedRows ?? 0;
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
        reason: 'Cancelled: no longer needed, because the student has already moved to the next step.',
        studentId,
        stage,
      },
      transaction,
    }
  );
  return (result as { affectedRows?: number }).affectedRows ?? 0;
}

/** A74: when a CRO takes over, the student's waiting STAGE_REMINDER jobs are cancelled. */
export async function cancelPendingStageReminders(studentId: number, transaction: Transaction): Promise<number> {
  const [result] = await sequelize.query(
    `UPDATE scheduled_jobs
        SET status = :cancelled, last_error = 'Escalated: the CRO has taken over', updated_at = UTC_TIMESTAMP()
      WHERE student_id = :studentId AND status = :pending AND job_type = :stageReminder`,
    {
      replacements: {
        cancelled: JOB_STATUSES.CANCELLED,
        pending: JOB_STATUSES.PENDING,
        stageReminder: JOB_TYPES.STAGE_REMINDER,
        studentId,
      },
      transaction,
    }
  );
  return (result as { affectedRows?: number }).affectedRows ?? 0;
}

// ── Worker: claim and finish jobs ────────────────────────────────────────────

/**
 * Claims up to `limit` due jobs for this worker, in one short transaction:
 *
 *   SELECT … FOR UPDATE OF job SKIP LOCKED
 *     - FOR UPDATE: the rows stay locked until we mark them RUNNING;
 *     - SKIP LOCKED: rows another worker is claiming right now are skipped,
 *       not waited for — so two workers never get the same job.
 *
 * A job is due when it is PENDING and run_at <= app time, or when it is RUNNING
 * but its lock expired (the worker that took it crashed). Jobs of paused
 * students are left alone until the student is resumed.
 *
 * Both claims use READ COMMITTED and an index-ordered scan, so a worker locks
 * only the rows it takes and other workers get the next ones.
 *
 * Times: run_at is APP time (clock.now(), moves with fast-forward). Locks are
 * about real processes, so locked_until uses the database's REAL time — a
 * fast-forward must not make running jobs look abandoned.
 */
export async function claimDueJobs(values: {
  workerId: string;
  limit: number;
  now: Date;
  lockMinutes: number;
}): Promise<Array<InstanceType<typeof ScheduledJob>>> {
  // READ COMMITTED: lock only the rows we take, not every row the scan passes (no gap locks).
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async t => {
    // Two small queries instead of one with OR, so each walks the (status, run_at)
    // index and stops at LIMIT — a second worker then finds the next rows free.
    const pick = (condition: string, limit: number) =>
      sequelize.query<{ id: number }>(
        // NOT EXISTS, not a JOIN: with a join MySQL switches to a hash join + sort,
        // reads and LOCKS every due row, and a second worker finds nothing free.
        // This shape walks the index in run_at order and stops at LIMIT (checked
        // with EXPLAIN and performance_schema.data_locks).
        `SELECT job.id
           FROM scheduled_jobs AS job
          WHERE ${condition}
            AND NOT EXISTS (SELECT 1 FROM students AS student
                             WHERE student.id = job.student_id AND student.is_automation_paused = 1)
          ORDER BY job.run_at ASC, job.id ASC
          LIMIT :limit
          FOR UPDATE OF job SKIP LOCKED`,
        {
          replacements: {
            pending: JOB_STATUSES.PENDING,
            running: JOB_STATUSES.RUNNING,
            now: sqlUtc(values.now),
            limit,
          },
          type: QueryTypes.SELECT,
          transaction: t,
        }
      );

    // 1. abandoned: RUNNING but the lock ran out (that worker crashed)
    const abandoned = await pick('job.status = :running AND job.locked_until < UTC_TIMESTAMP()', values.limit);
    // 2. due: PENDING and run_at has come (app time)
    const due =
      abandoned.length < values.limit
        ? await pick('job.status = :pending AND job.run_at <= :now', values.limit - abandoned.length)
        : [];

    const ids = [...abandoned, ...due].map(row => row.id);
    if (ids.length === 0) return [];
    await sequelize.query(
      `UPDATE scheduled_jobs
          SET status = :running,
              attempt_count = attempt_count + 1,
              locked_until = UTC_TIMESTAMP() + INTERVAL :lockMinutes MINUTE,
              locked_by_worker_id = :workerId,
              updated_at = UTC_TIMESTAMP()
        WHERE id IN (:ids)`,
      {
        replacements: {
          running: JOB_STATUSES.RUNNING,
          lockMinutes: values.lockMinutes,
          workerId: values.workerId,
          ids,
        },
        transaction: t,
      }
    );
    return ScheduledJob.findAll({
      where: { id: ids },
      order: [
        ['run_at', 'ASC'],
        ['id', 'ASC'],
      ],
      transaction: t,
    });
  });
}

const unlocked = { locked_until: null, locked_by_worker_id: null };

export async function markJobDone(jobId: number, completedAt: Date, note: string | null = null) {
  await ScheduledJob.update(
    { status: JOB_STATUSES.DONE, completed_at: completedAt, last_error: note, ...unlocked },
    { where: { id: jobId } }
  );
}

export async function markJobCancelled(jobId: number, reason: string) {
  await ScheduledJob.update(
    { status: JOB_STATUSES.CANCELLED, last_error: reason, ...unlocked },
    { where: { id: jobId } }
  );
}

/** Back to PENDING at a new time. `refundAttempt`: a reschedule (quiet hours) is not a failed try. */
export async function rescheduleJob(jobId: number, runAt: Date, reason: string, refundAttempt: boolean) {
  await sequelize.query(
    `UPDATE scheduled_jobs
        SET status = :pending, run_at = :runAt, last_error = :reason,
            attempt_count = IF(:refund, GREATEST(attempt_count - 1, 0), attempt_count),
            locked_until = NULL, locked_by_worker_id = NULL, updated_at = UTC_TIMESTAMP()
      WHERE id = :jobId`,
    { replacements: { pending: JOB_STATUSES.PENDING, runAt: sqlUtc(runAt), reason, refund: refundAttempt, jobId } }
  );
}

export async function markJobFailed(jobId: number, error: string) {
  await ScheduledJob.update({ status: JOB_STATUSES.FAILED, last_error: error, ...unlocked }, { where: { id: jobId } });
}
