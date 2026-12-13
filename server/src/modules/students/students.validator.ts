import { param, query } from 'express-validator';

import { STAGE_LIST } from '@alcovia/shared/stages.ts';

export const listStudentsRules = [
  query('stage')
    .optional()
    .isIn([...STAGE_LIST])
    .withMessage(`stage must be one of ${STAGE_LIST.join(', ')}`),
];

export const studentIdRules = [param('studentId').isInt({ min: 1 }).toInt().withMessage('Invalid student id')];
