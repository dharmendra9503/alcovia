import type { JobType } from '@alcovia/shared/statuses.ts';

import type { JobHandler } from '../job-handler.ts';

/**
 * Job type → handler. Adding a job type: add it to JOB_TYPES
 * (shared/src/statuses.ts), write a handler, register it here.
 *
 * A job type with no handler yet is not failed: the runner puts it back for
 * later (an older worker may be running next to a newer API during a deploy).
 */
export const JOB_HANDLERS: Partial<Record<JobType, JobHandler>> = {};
