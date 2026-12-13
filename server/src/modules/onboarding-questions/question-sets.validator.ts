import { body, param } from 'express-validator';

import { ANSWER_TYPES } from '@alcovia/shared/statuses.ts';

/** Shape only. The meaning (keys, rules, options) is checked by validateQuestionSet before publishing. */
export const setIdRules = [param('setId').isInt({ min: 1 }).toInt()];

export const saveDraftRules = [
  ...setIdRules,
  body('name').isString().trim().isLength({ min: 3, max: 150 }).withMessage('Give the set a name'),
  body('questions').isArray({ min: 0, max: 50 }).withMessage('questions must be a list (max 50)'),
  body('questions.*.question_key').isString().isLength({ max: 60 }),
  body('questions.*.question_text').isString().isLength({ max: 500 }),
  body('questions.*.answer_type').isIn(Object.values(ANSWER_TYPES)),
  body('questions.*.answer_options').optional({ values: 'null' }).isArray({ max: 20 }),
  body('questions.*.answer_options.*').optional().isString().isLength({ max: 100 }),
  body('questions.*.show_if_rule').optional({ values: 'null' }).isObject(),
];
