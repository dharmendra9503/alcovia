import { Router } from 'express';

import type { SimulatePaymentRequest } from '@alcovia/shared/api-types.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';

import { badRequest } from '#core/errors.ts';
import { requireStaff } from '#http/middlewares/require-staff.ts';
import { requireTestMode } from '#http/middlewares/require-test-mode.ts';
import { validate } from '#http/middlewares/validate.ts';
import { getSetting, setSetting } from '#modules/settings/settings.service.ts';

import { findNotificationById } from '#modules/notifications/notifications.repository.ts';
import { applyDeliveryStatus } from '#modules/notifications/delivery-status.service.ts';

import {
  advanceClockByHours,
  advanceClockToNextJob,
  advanceClockToNextMorning,
  getClockState,
  resetClock,
} from './clock.service.ts';
import { simulateRazorpayPayment } from './dev-tools.service.ts';
import { advanceClockRules, simulateStatusRules, simulatePaymentRules } from './dev-tools.validator.ts';

/** Demo tools. Every route here is test mode only and needs a staff login. */
export const devToolsRouter = Router();

devToolsRouter.use('/dev', requireTestMode, requireStaff);

/** POST /api/dev/razorpay/payments — fake a captured Razorpay payment (signed webhook). */
devToolsRouter.post('/dev/razorpay/payments', ...simulatePaymentRules, validate, async (req, res) => {
  res.json(await simulateRazorpayPayment(req.body as SimulatePaymentRequest));
});

/** GET /api/dev/mock-failures — which mock channels fail on purpose. */
devToolsRouter.get('/dev/mock-failures', async (_req, res) => {
  res.json({ failures: await getSetting(SETTING_KEYS.MOCK_CHANNEL_FAILURES) });
});

/** PUT /api/dev/mock-failures — e.g. { "WHATSAPP": "permanent", "SMS": "temporary", "EMAIL": "none" }. */
devToolsRouter.put('/dev/mock-failures', async (req, res) => {
  try {
    const { newValue } = await setSetting(SETTING_KEYS.MOCK_CHANNEL_FAILURES, req.body, req.staff!.id);
    res.json({ failures: newValue });
  } catch (error) {
    throw badRequest((error as Error).message);
  }
});

// ── Fast-forward clock ───────────────────────────────────────────────────────

/** GET /api/dev/clock — app time, offset and when the next job is due. */
devToolsRouter.get('/dev/clock', async (_req, res) => {
  res.json(await getClockState());
});

/** POST /api/dev/clock/advance — { hours } or { to: "next-morning" | "next-job" }. */
devToolsRouter.post('/dev/clock/advance', ...advanceClockRules, validate, async (req, res) => {
  const { hours, to } = req.body as { hours?: number; to?: 'next-morning' | 'next-job' };
  const staffId = req.staff!.id;
  if (to === 'next-morning') return void res.json(await advanceClockToNextMorning(staffId));
  if (to === 'next-job') return void res.json(await advanceClockToNextJob(staffId));
  res.json(await advanceClockByHours(hours ?? 1, staffId));
});

/** POST /api/dev/clock/reset — back to real time. */
devToolsRouter.post('/dev/clock/reset', async (req, res) => {
  res.json(await resetClock(req.staff!.id));
});

// ── Provider status (what a provider webhook would report) ───────────────────

/** POST /api/dev/notifications/:notificationId/status — { status: READ | DELIVERED | FAILED | BOUNCED }. */
devToolsRouter.post('/dev/notifications/:notificationId/status', ...simulateStatusRules, validate, async (req, res) => {
  const notification = await findNotificationById(Number(req.params.notificationId));
  if (!notification?.provider_message_id)
    throw badRequest('Only a message the provider accepted can get a status update');
  const status = req.body.status as 'READ' | 'DELIVERED' | 'FAILED' | 'BOUNCED';
  const outcome = await applyDeliveryStatus({
    providerMessageId: notification.provider_message_id,
    providerEventId: `sim:${notification.id}:${status}:${Date.now()}`,
    status,
    reason: status === 'BOUNCED' ? 'Simulated hard bounce' : status === 'FAILED' ? 'Simulated undelivered' : null,
    raw: { simulated: true, status },
  });
  res.json({ outcome });
});
