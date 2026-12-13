import type { RequestHandler } from 'express';

import { readCookie } from '#core/cookies.ts';
import { unauthorized } from '#core/errors.ts';
import { getStaffFromToken, SESSION_COOKIE_NAME } from '#modules/auth/auth.service.ts';

/**
 * Put in front of every admin route: sets req.staff, or answers 401.
 *   router.post('/admin/trials', requireStaff, grantTrialRules, validate, handler)
 */
export const requireStaff: RequestHandler = async (req, _res, next) => {
  try {
    const staff = await getStaffFromToken(readCookie(req, SESSION_COOKIE_NAME));
    if (!staff) return next(unauthorized());
    req.staff = staff;
    next();
  } catch (error) {
    next(error);
  }
};
