import { param, query } from 'express-validator';

import { STAGE_LIST } from '@alcovia/shared/stages.ts';

export const listStudentsRules = [
  query('stage')
    .optional({ values: 'falsy' })
    .isIn([...STAGE_LIST])
    .withMessage(`stage must be one of ${STAGE_LIST.join(', ')}`),
  query('q').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  query('croId')
    .optional({ values: 'falsy' })
    .custom(value => value === 'none' || /^\d+$/.test(String(value)))
    .withMessage('croId must be a staff id or "none"'),
  query('source').optional({ values: 'falsy' }).isString().isLength({ max: 40 }),
  query('flag').optional({ values: 'falsy' }).isIn(['escalated', 'paused']),
];

export const studentIdRules = [param('studentId').isInt({ min: 1 }).toInt().withMessage('Invalid student id')];
