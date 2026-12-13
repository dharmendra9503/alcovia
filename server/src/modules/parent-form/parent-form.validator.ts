import { body, param } from 'express-validator';

import { normalizeIndianMobile } from '#core/phone.ts';

export const CLASS_GRADES = ['6', '7', '8', '9', '10', '11', '12'] as const;

export const tokenRules = [
  param('token')
    .isString()
    .isLength({ min: 20, max: 100 })
    .matches(/^[A-Za-z0-9_-]+$/),
];

export const submitFormRules = [
  ...tokenRules,
  body('studentName').isString().trim().isLength({ min: 2, max: 150 }).withMessage("Enter your child's name"),
  body('studentPhone')
    .isString()
    .custom(value => normalizeIndianMobile(value) !== null)
    .withMessage("Enter your child's 10-digit mobile number"),
  body('classGrade')
    .isIn([...CLASS_GRADES])
    .withMessage('Choose the class'),
  body('schoolName').isString().trim().isLength({ min: 2, max: 200 }).withMessage('Enter the school name'),
  body('city').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Enter the city'),
  body('consent')
    .isBoolean({ strict: true })
    .custom(value => value === true)
    .withMessage('Please give consent to continue'),
];
