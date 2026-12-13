import { Router } from 'express';

import type { SimulatePaymentRequest } from '@alcovia/shared/api-types.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';

import { badRequest } from '#core/errors.ts';
import { requireStaff } from '#http/middlewares/require-staff.ts';
import { requireTestMode } from '#http/middlewares/require-test-mode.ts';
import { validate } from '#http/middlewares/validate.ts';
import { getSetting, setSetting } from '#modules/settings/settings.service.ts';

import { simulateRazorpayPayment } from './dev-tools.service.ts';
import { simulatePaymentRules } from './dev-tools.validator.ts';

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
