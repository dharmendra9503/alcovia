import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
import type { StudentModel } from '#models/Student.ts';

/**
 * What every job handler receives and returns. One handler per job type,
 * registered in handlers/index.ts.
 *
 * Handlers return what should happen to the job; the runner writes it.
 * Throwing means "something broke" (database down, bug): the runner retries
 * the job with a back-off and, after max_attempts, marks it FAILED.
 */
export interface JobContext {
  job: ScheduledJobModel;
  /** The job's student, already checked: exists, not closed, in the expected stage. Null for system jobs. */
  student: StudentModel | null;
  /** clock.now() when the job started. */
  now: Date;
}

export type JobResult =
  /** Finished. */
  | { status: 'done'; note?: string }
  /** Not needed any more (e.g. the parent already submitted). */
  | { status: 'skipped'; reason: string }
  /** Not now: run again at `runAt` (e.g. quiet hours). Does not use up an attempt. */
  | { status: 'rescheduled'; runAt: Date; reason: string };

export type JobHandler = (context: JobContext) => Promise<JobResult>;
