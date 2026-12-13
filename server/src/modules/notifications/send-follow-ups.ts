import { formatInTimeZone } from 'date-fns-tz';
import type { Transaction } from 'sequelize';

import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { JOB_TYPES, type Channel } from '@alcovia/shared/statuses.ts';
import { CHANNEL_LABELS } from '@alcovia/shared/plain-words.ts';

import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

import { decideAfterSendFailure } from './send-decisions.ts';
import type { SendNotificationPayload } from './send-payload.ts';

/**
 * After a failed send, schedule the next try as a NEW job (so it is saved and
 * survives a restart): the same channel later (RETRY_NOTIFICATION), or the next
 * channel now (SEND_NOTIFICATION with channelIndex + 1).
 * Used by the sender and by late failures reported through status webhooks.
 */
export async function scheduleNextTryAfterFailure(
  values: {
    job: Pick<ScheduledJobModel, 'dedupe_key' | 'student_id' | 'expected_student_stage'>;
    payload: SendNotificationPayload;
    failedNotificationId: number;
    channel: Channel;
    channelIndex: number;
    isPermanent: boolean;
    now: Date;
  },
  transaction: Transaction
): Promise<string> {
  const { job, payload, failedNotificationId, channel, channelIndex, isPermanent, now } = values;
  const rootKey = payload.rootKey ?? job.dedupe_key;
  const attempt = payload.attempt ?? 1;
  const retryDelaysMinutes = await getSetting(SETTING_KEYS.RETRY_DELAYS_MINUTES, transaction);
  const decision = decideAfterSendFailure({ attempt, retryDelaysMinutes, isPermanent, now });

  if (decision.action === 'retry') {
    await scheduleJobs(
      [
        {
          jobType: JOB_TYPES.RETRY_NOTIFICATION,
          dedupeKey: `${rootKey}|${channel}|try${decision.nextAttempt}`,
          runAt: decision.runAt,
          studentId: job.student_id,
          expectedStudentStage: job.expected_student_stage,
          payload: { ...payload, rootKey, channelIndex, attempt: decision.nextAttempt },
        },
      ],
      transaction
    );
    return `Will try ${CHANNEL_LABELS[channel]} again at ${formatInTimeZone(decision.runAt, 'Asia/Kolkata', 'h:mm:ss a')} IST (try ${decision.nextAttempt}).`;
  }

  await scheduleJobs(
    [
      {
        jobType: JOB_TYPES.SEND_NOTIFICATION,
        dedupeKey: `${rootKey}|after:${failedNotificationId}`,
        runAt: now,
        studentId: job.student_id,
        expectedStudentStage: job.expected_student_stage,
        payload: {
          ...payload,
          rootKey,
          channelIndex: channelIndex + 1,
          attempt: 1,
          fallbackForNotificationId: failedNotificationId,
        },
      },
    ],
    transaction
  );
  return 'Will try the next channel.';
}
