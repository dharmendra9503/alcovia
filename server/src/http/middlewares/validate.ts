import type { RequestHandler } from 'express';
import { validationResult } from 'express-validator';

import { badRequest } from '#core/errors.ts';

/**
 * Put after a module's express-validator rules:
 *   router.post('/trials', ...grantTrialRules, validate, handler)
 */
export const validate: RequestHandler = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  next(
    badRequest(
      'Invalid request',
      result.array().map(issue => ({ field: 'path' in issue ? issue.path : undefined, message: issue.msg }))
    )
  );
};
