import { body, param } from 'express-validator';

/** Light checks only: the simulator may send bad data on purpose to show how failures are recorded. */
export const simulatePaymentRules = [
  body('parentName').isString().isLength({ max: 150 }),
  body('parentPhone').isString().isLength({ max: 30 }),
  body('parentEmail').optional({ values: 'null' }).isString().isLength({ max: 191 }),
  body('studentName').isString().isLength({ max: 150 }),
  body('paymentId')
    .optional({ values: 'falsy' })
    .isString()
    .matches(/^[A-Za-z0-9_]{3,60}$/)
    .withMessage('paymentId: letters, digits and _ only'),
  body('deliveries').optional().isInt({ min: 1, max: 3 }).toInt(),
];

export const advanceClockRules = [
  body('hours')
    .optional()
    .isFloat({ min: 0.1, max: 24 * 14 })
    .toFloat(),
  body('to').optional().isIn(['next-morning', 'next-job']),
];

export const simulateStatusRules = [
  param('notificationId').isInt({ min: 1 }),
  body('status').isIn(['READ', 'DELIVERED', 'FAILED', 'BOUNCED']),
];
