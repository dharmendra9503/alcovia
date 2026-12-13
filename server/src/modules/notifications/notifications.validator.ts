import { body, param } from 'express-validator';

import { PROVIDER_NAMES } from '@alcovia/shared/statuses.ts';

export const deliveryWebhookRules = [
  param('providerName').isIn(Object.values(PROVIDER_NAMES)),
  body('providerEventId').isString().isLength({ min: 1, max: 191 }),
  body('providerMessageId').isString().isLength({ min: 1, max: 191 }),
  body('status').isIn(['DELIVERED', 'READ', 'FAILED', 'BOUNCED']),
  body('reason').optional({ values: 'null' }).isString().isLength({ max: 500 }),
];
