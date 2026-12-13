import { body } from 'express-validator';

import { normalizeIndianMobile } from '#core/phone.ts';

export const grantTrialRules = [
  body('trialRequestId').isUUID().withMessage('trialRequestId must be a UUID created when the form was opened'),
  body('parentName').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Enter the parent name'),
  body('parentPhone')
    .isString()
    .custom(value => normalizeIndianMobile(value) !== null)
    .withMessage('Enter a valid Indian mobile number'),
  body('parentEmail')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .isEmail()
    .withMessage('Enter a valid email')
    .isLength({ max: 191 }),
  body('studentName').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Enter the student name'),
];
