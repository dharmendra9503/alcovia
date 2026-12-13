import { body, query } from 'express-validator';

export const stateRules = [query('focus').optional().isString().isLength({ max: 60 })];

export const submitAnswerRules = [
  body('questionKey').isString().isLength({ min: 1, max: 60 }),
  body('value').exists({ values: 'null' }).withMessage('Answer the question'),
];
