import { addMinutes } from 'date-fns';

import { JOB_STATUSES, JOB_TYPES } from '@alcovia/shared/statuses.ts';

import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { ScheduledJob } from '#models/index.ts';
import type { JobHandler } from '#modules/scheduler/job-handler.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import {
  findStuckSends,
  markNotificationAccepted,
  markNotificationFailed,
  markNotificationUnconfirmed,
} from '../notifications.repository.ts';
import { getProviderByName } from '../providers/index.ts';

const EVERY_MINUTES = 5;
/** A send that has been SENDING for this long (real time) belonged to a worker that died. */
const STUCK_AFTER_MINUTES = 5;

/**
 * RECOVER_STUCK_SENDS — runs every 5 minutes (A66).
 * Asks the provider what happened to each stuck send, using our reference.
 * If it can't tell us, the message becomes UNCONFIRMED and shows in Needs
 * attention for a person to decide — it is NEVER resent automatically,
 * because sending twice is worse than a human checking.
 */
export const recoverStuckSendsHandler: JobHandler = async ({ job, now }) => {
  const stuck = await findStuckSends(STUCK_AFTER_MINUTES);
  for (const row of stuck) {
    const status = (await getProviderByName(row.provider_name)?.lookupStatus(row.idempotency_key)) ?? null;
    if (status === 'ACCEPTED') await markNotificationAccepted(row.id, `recovered:${row.idempotency_key}`, now);
    else if (status === 'FAILED') await markNotificationFailed(row.id, 'Provider reported failure after a crash');
    else await markNotificationUnconfirmed(row.id, 'Worker stopped mid-send and the provider could not confirm');
  }
  if (stuck.length > 0) logger.warn('notifications.recovered_stuck_sends', { count: stuck.length });
  // The next run is keyed by THIS job's id: unique, so a run that was early or
  // late can never collide with an existing key and break the chain.
  await sequelize.transaction(t =>
    scheduleJobs(
      [
        {
          jobType: JOB_TYPES.RECOVER_STUCK_SENDS,
          dedupeKey: `${JOB_TYPES.RECOVER_STUCK_SENDS}:after:${job.id}`,
          runAt: addMinutes(now, EVERY_MINUTES),
          studentId: null,
          expectedStudentStage: null,
        },
      ],
      t
    )
  );
  return {
    status: 'done',
    note:
      stuck.length === 0
        ? 'No stuck messages found.'
        : `Found ${stuck.length} message${stuck.length === 1 ? '' : 's'} stuck while sending. Marked “Not confirmed” for staff to check.`,
  };
};

/**
 * Worker start-up: make sure the chain exists (e.g. after a first deploy).
 * Adds a run only if none is waiting; the 5-minute slot in the key stops two
 * workers starting together from adding two.
 */
export async function ensureRecoverStuckSendsScheduled(runAt: Date): Promise<void> {
  const waiting = await ScheduledJob.count({
    where: { job_type: JOB_TYPES.RECOVER_STUCK_SENDS, status: [JOB_STATUSES.PENDING, JOB_STATUSES.RUNNING] },
  });
  if (waiting > 0) return;
  const slot = Math.floor(runAt.getTime() / (EVERY_MINUTES * 60_000));
  await sequelize.transaction(t =>
    scheduleJobs(
      [
        {
          jobType: JOB_TYPES.RECOVER_STUCK_SENDS,
          dedupeKey: `${JOB_TYPES.RECOVER_STUCK_SENDS}:start:${slot}`,
          runAt,
          studentId: null,
          expectedStudentStage: null,
        },
      ],
      t
    )
  );
}
