import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

import { config } from '#config/env.config.ts';
import { unauthorized } from '#core/errors.ts';

/**
 * The student app's own bearer token (separate audience from staff logins, so
 * a student token can never open the admin panel). Holds only the student id.
 */
const AUDIENCE = 'student-app';

export function signStudentToken(studentId: number): string {
  return jwt.sign({ sub: String(studentId) }, config.get('ACCESS_TOKEN_SECRET'), {
    audience: AUDIENCE,
    expiresIn: '30d',
    algorithm: 'HS256',
  });
}

/** Sets res.locals.studentId from "Authorization: Bearer <token>", or answers 401. */
export const requireStudent: RequestHandler = (req, res, next) => {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return next(unauthorized('Please log in to the app'));
  try {
    const payload = jwt.verify(token, config.get('ACCESS_TOKEN_SECRET'), { audience: AUDIENCE, algorithms: ['HS256'] });
    const studentId = Number(typeof payload === 'object' ? payload.sub : NaN);
    if (!Number.isInteger(studentId)) return next(unauthorized('Please log in to the app'));
    res.locals.studentId = studentId;
    next();
  } catch {
    next(unauthorized('Your session has ended. Please log in again.'));
  }
};
