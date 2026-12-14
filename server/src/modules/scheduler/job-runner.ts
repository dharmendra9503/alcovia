import { addMinutes } from 'date-fns';

import { STAGES } from '@alcovia/shared/stages.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { stageLabel } from '@alcovia/shared/plain-words.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import { Student } from '#models/index.ts';
import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

import { JOB_HANDLERS } from './handlers/index.ts';
import type { JobResult } from './job-handler.ts';
import { decideAfterJobError } from './job-retry-policy.ts';
import { claimDueJobs, markJobCancelled, markJobDone, markJobFailed, rescheduleJob } from './scheduler.repository.ts';

/**
 * One worker tick: if automation is on, claim due jobs and run them one by one.
 * Returns how many jobs were run (0 when switched off or nothing is due).
 */
export async function runDueJobs(workerId: string): Promise<number> {
  // Master switch (A34): off = nothing automatic happens, jobs simply wait.
  if (!(await getSetting(SETTING_KEYS.IS_AUTOMATION_ENABLED))) return 0;

  const jobs = await claimDueJobs({
    workerId,
    limit: config.get('WORKER_BATCH_SIZE'),
    now: clock.now(),
    lockMinutes: config.get('WORKER_JOB_LOCK_MINUTES'),
  });
  for (const job of jobs) await runJob(job);
  return jobs.length;
}

/** Runs one claimed job and records the outcome. Never throws. */
export async function runJob(job: ScheduledJobModel): Promise<void> {
  const now = clock.now();
  const log = { jobId: job.id, jobType: job.job_type, studentId: job.student_id, attempt: job.attempt_count };

  try {
    // A crashed worker can leave a job RUNNING; after the lock expires it is claimed again.
    // If that keeps happening, stop instead of looping forever.
    if (job.attempt_count > job.max_attempts) {
      await markJobFailed(
        job.id,
        `Failed after ${job.max_attempts} tries. Shown in Needs attention for staff to check.`
      );
      logger.error('job.failed', { ...log, reason: 'too many attempts' });
      return;
    }

    const handler = JOB_HANDLERS[job.job_type];
    if (!handler) {
      await rescheduleJob(job.id, addMinutes(now, 5), `No handler for ${job.job_type} in this worker yet`, true);
      logger.warn('job.no_handler', log);
      return;
    }

    // Generic safety checks, so no handler has to remember them.
    let student = null;
    if (job.student_id !== null) {
      student = await Student.findByPk(job.student_id);
      if (!student) return void (await markJobCancelled(job.id, 'Cancelled: student not found.'));
      if (student.current_stage === STAGES.CLOSED)
        return void (await markJobCancelled(job.id, 'Cancelled: this student has been closed.'));
      if (job.expected_student_stage && student.current_stage !== job.expected_student_stage) {
        return void (await markJobCancelled(
          job.id,
          `Cancelled: no longer needed, because the student has moved on to “${stageLabel(student.current_stage)}”.`
        ));
      }
    }

    const result: JobResult = await handler({ job, student, now });
    if (result.status === 'done') await markJobDone(job.id, clock.now(), result.note ?? null);
    else if (result.status === 'skipped') await markJobCancelled(job.id, result.reason);
    else await rescheduleJob(job.id, result.runAt, result.reason, true);
    logger.info(`job.${result.status}`, log);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const decision = decideAfterJobError(job.attempt_count, job.max_attempts, now);
    try {
      if (decision.action === 'retry') await rescheduleJob(job.id, decision.runAt, message, false);
      else await markJobFailed(job.id, message);
    } catch (writeError) {
      // The lock expires on its own and another tick picks the job up again.
      logger.error('job.outcome_not_saved', { ...log, message: String(writeError) });
    }
    logger.error('job.error', { ...log, message, next: decision.action });
  }
}
