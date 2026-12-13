import type { Stage } from '@alcovia/shared/stages.ts';
import type { JobType } from '@alcovia/shared/statuses.ts';

/** A job to be added to `scheduled_jobs`. Built by stage hooks and handlers, saved by scheduleJobs(). */
export interface JobSpec {
  jobType: JobType;
  /** Unique name of this job; the same key is never scheduled twice (UNIQUE in the database). */
  dedupeKey: string;
  runAt: Date;
  studentId: number | null;
  /** The job is skipped if the student has left this stage by the time it runs. */
  expectedStudentStage: Stage | null;
  payload?: Record<string, unknown>;
}
