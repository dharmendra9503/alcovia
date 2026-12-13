import { UniqueConstraintError } from 'sequelize';

import { DELIVERY_STATUS_RANK, DELIVERY_STATUSES, JOB_TYPES, type DeliveryStatus } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { Parent, ScheduledJob, Student } from '#models/index.ts';

import { getChannelOrder } from './channel-policy.ts';
import {
  blockParentContact,
  insertStatusEvent,
  lockNotificationByProviderMessageId,
  setDeliveryStatus,
} from './notifications.repository.ts';
import { scheduleNextTryAfterFailure } from './send-follow-ups.ts';
import type { SendNotificationPayload } from './send-payload.ts';

export type StatusUpdateOutcome = 'applied' | 'duplicate' | 'ignored_older' | 'unknown_message';

/**
 * One delivery update from a provider (delivered, read, failed, bounced).
 * Every provider webhook — and the mock providers — end up here.
 *
 * - Idempotent: notification_status_events.provider_event_id is UNIQUE, so the
 *   same webhook delivered twice is stored once.
 * - Forward only: DELIVERED never goes back to ACCEPTED because webhooks arrived
 *   out of order (DELIVERY_STATUS_RANK). FAILED / BOUNCED are final.
 * - A late failure (accepted, then bounced) blocks the address and falls back
 *   to the next channel, like a failure at send time.
 */
export async function applyDeliveryStatus(update: {
  providerMessageId: string;
  providerEventId: string;
  status: DeliveryStatus;
  reason?: string | null;
  raw: Record<string, unknown>;
}): Promise<StatusUpdateOutcome> {
  try {
    return await sequelize.transaction(async t => {
      const notification = await lockNotificationByProviderMessageId(update.providerMessageId, t);
      if (!notification) return 'unknown_message';

      await insertStatusEvent(
        {
          notificationId: notification.id,
          providerEventId: update.providerEventId,
          status: update.status,
          raw: update.raw,
        },
        t
      );

      const current = notification.delivery_status as DeliveryStatus;
      const isFinal = current === DELIVERY_STATUSES.FAILED || current === DELIVERY_STATUSES.BOUNCED;
      if (isFinal || DELIVERY_STATUS_RANK[update.status] <= DELIVERY_STATUS_RANK[current]) return 'ignored_older';

      await setDeliveryStatus(notification.id, update.status, update.reason ?? null, t);

      const failedLate = update.status === DELIVERY_STATUSES.FAILED || update.status === DELIVERY_STATUSES.BOUNCED;
      if (failedLate && notification.scheduled_job_id) {
        const job = await ScheduledJob.findByPk(notification.scheduled_job_id, { transaction: t });
        const student = await Student.findByPk(notification.student_id, { transaction: t });
        const payload = job?.job_payload as SendNotificationPayload | null;
        if (
          job &&
          student &&
          payload &&
          (job.job_type === JOB_TYPES.SEND_NOTIFICATION || job.job_type === JOB_TYPES.RETRY_NOTIFICATION)
        ) {
          if (update.status === DELIVERY_STATUSES.BOUNCED && notification.recipient_type === 'PARENT') {
            const parent = await Parent.findByPk(student.parent_id, { transaction: t });
            if (parent) await blockParentContact(parent.id, notification.channel, t);
          }
          const order = payload.channels ?? (await getChannelOrder(payload.recipientType, payload.templateKey));
          await scheduleNextTryAfterFailure(
            {
              job,
              payload,
              failedNotificationId: notification.id,
              channel: notification.channel,
              channelIndex: Math.max(0, order.indexOf(notification.channel)),
              isPermanent: true,
              now: clock.now(),
            },
            t
          );
        }
      }
      logger.info('delivery_status.applied', { notificationId: notification.id, status: update.status });
      return 'applied';
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) return 'duplicate';
    throw error;
  }
}
