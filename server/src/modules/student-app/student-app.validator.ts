import { body, param } from 'express-validator';

export const appLinkRules = [
  param('studentId').isInt({ min: 1 }).toInt(),
  param('token')
    .isString()
    .isLength({ min: 20, max: 100 })
    .matches(/^[A-Za-z0-9_-]+$/),
];

export const loginRules = [
  body('phone').isString().isLength({ min: 10, max: 20 }).withMessage('Enter your mobile number'),
  body('otp')
    .isString()
    .matches(/^\d{6}$/)
    .withMessage('Enter the 6-digit code'),
];
