import { Router } from 'express';

import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

import type { OutboxFilters, OutboxResponse } from '@alcovia/shared/api-types.ts';
import type { DeliveryStatus } from '@alcovia/shared/statuses.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { requireTestMode } from '#http/middlewares/require-test-mode.ts';
import { validate } from '#http/middlewares/validate.ts';

import { applyDeliveryStatus } from './delivery-status.service.ts';
import { getNotifications } from './notifications.service.ts';
import { deliveryWebhookRules, outboxFilterRules } from './notifications.validator.ts';

const IST = 'Asia/Kolkata';

export const notificationsRouter = Router();

/**
 * POST /api/webhooks/delivery/:providerName — delivery updates in the mock
 * providers' format. Each real provider (MSG91, WhatsApp Cloud, SES via SNS)
 * gets its own route that checks the provider's signature, reads its format
 * and calls the same applyDeliveryStatus(). Test mode only in this build.
 */
notificationsRouter.post(
  '/webhooks/delivery/:providerName',
  requireTestMode,
  ...deliveryWebhookRules,
  validate,
  async (req, res) => {
    const input = req.body as {
      providerEventId: string;
      providerMessageId: string;
      status: DeliveryStatus;
      reason?: string;
    };
    const outcome = await applyDeliveryStatus({ ...input, raw: req.body as Record<string, unknown> });
    // 200 even for duplicates / unknown ids: retrying would not change anything.
    res.json({ outcome });
  }
);

/** Start of "today" in IST, or 7 days ago (real time: created_at is real time). */
function periodStart(period: OutboxFilters['period']): Date | undefined {
  if (period === '7d') return new Date(Date.now() - 7 * 86_400_000);
  if (period === 'today') return fromZonedTime(`${formatInTimeZone(new Date(), IST, 'yyyy-MM-dd')}T00:00:00`, IST);
  return undefined;
}

/** GET /api/admin/notifications?q=&croId=&channel=&status=&recipientType=&templateKey=&period= — the outbox. */
notificationsRouter.get('/admin/notifications', requireStaff, ...outboxFilterRules, validate, async (req, res) => {
  const query = req.query as OutboxFilters;
  const body: OutboxResponse = {
    notifications: await getNotifications({
      q: query.q || undefined,
      croId: query.croId ? Number(query.croId) : undefined,
      channel: query.channel || undefined,
      status: query.status || undefined,
      recipientType: query.recipientType || undefined,
      templateKey: query.templateKey || undefined,
      since: periodStart(query.period),
      limit: 200,
    }),
  };
  res.json(body);
});
