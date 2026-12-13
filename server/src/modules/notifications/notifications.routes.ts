import { Router } from 'express';

import type { DeliveryStatus } from '@alcovia/shared/statuses.ts';

import { requireTestMode } from '#http/middlewares/require-test-mode.ts';
import { validate } from '#http/middlewares/validate.ts';

import { applyDeliveryStatus } from './delivery-status.service.ts';
import { deliveryWebhookRules } from './notifications.validator.ts';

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
