import { Router } from 'express';

import type { SimulatePaymentRequest } from '@alcovia/shared/api-types.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { requireTestMode } from '#http/middlewares/require-test-mode.ts';
import { validate } from '#http/middlewares/validate.ts';

import { simulateRazorpayPayment } from './dev-tools.service.ts';
import { simulatePaymentRules } from './dev-tools.validator.ts';

/** Demo tools. Every route here is test mode only and needs a staff login. */
export const devToolsRouter = Router();

devToolsRouter.use('/dev', requireTestMode, requireStaff);

/** POST /api/dev/razorpay/payments — fake a captured Razorpay payment (signed webhook). */
devToolsRouter.post('/dev/razorpay/payments', ...simulatePaymentRules, validate, async (req, res) => {
  res.json(await simulateRazorpayPayment(req.body as SimulatePaymentRequest));
});
