import { body, param, query } from 'express-validator';

import {
  CHANNEL_LIST,
  DELIVERY_STATUSES,
  PROVIDER_NAMES,
  RECIPIENT_TYPE_LIST,
  TEMPLATE_KEYS,
} from '@alcovia/shared/statuses.ts';

export const deliveryWebhookRules = [
  param('providerName').isIn(Object.values(PROVIDER_NAMES)),
  body('providerEventId').isString().isLength({ min: 1, max: 191 }),
  body('providerMessageId').isString().isLength({ min: 1, max: 191 }),
  body('status').isIn(['DELIVERED', 'READ', 'FAILED', 'BOUNCED']),
  body('reason').optional({ values: 'null' }).isString().isLength({ max: 500 }),
];

export const outboxFilterRules = [
  query('q').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  query('croId').optional({ values: 'falsy' }).isInt({ min: 1 }),
  query('channel').optional({ values: 'falsy' }).isIn(CHANNEL_LIST),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(['problems', ...Object.values(DELIVERY_STATUSES)]),
  query('recipientType').optional({ values: 'falsy' }).isIn(RECIPIENT_TYPE_LIST),
  query('templateKey').optional({ values: 'falsy' }).isIn(Object.values(TEMPLATE_KEYS)),
  query('period').optional({ values: 'falsy' }).isIn(['today', '7d', 'all']),
];
