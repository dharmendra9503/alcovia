import { Router, type CookieOptions } from 'express';

import type { LoginRequest, SessionResponse } from '@alcovia/shared/api-types.ts';

import { config } from '#config/env.config.ts';
import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { login, SESSION_COOKIE_NAME } from './auth.service.ts';
import { loginRules } from './auth.validator.ts';

export const authRouter = Router();

/**
 * httpOnly: page scripts cannot read the token (protects against XSS theft).
 * Secure in production (HTTPS only). SameSite from COOKIE_SAME_SITE: 'lax' when
 * the web app is served from the same site as the API (local, or SERVE_WEB_APP);
 * 'none' only if the web app lives on another domain.
 */
function sessionCookieOptions(): CookieOptions {
  const isProduction = config.get('NODE_ENV') === 'production';
  const sameSite = config.get('COOKIE_SAME_SITE');
  return { httpOnly: true, secure: isProduction || sameSite === 'none', sameSite, path: '/' };
}

/** POST /api/auth/login */
authRouter.post('/auth/login', ...loginRules, validate, async (req, res) => {
  const { email, password } = req.body as LoginRequest;
  const { staff, token, expiresAt } = await login(email, password);
  res.cookie(SESSION_COOKIE_NAME, token, { ...sessionCookieOptions(), expires: expiresAt });
  const body: SessionResponse = { staff };
  res.json(body);
});

/** POST /api/auth/logout */
authRouter.post('/auth/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());
  res.status(204).end();
});

/** GET /api/auth/me — who is logged in (401 if nobody). */
authRouter.get('/auth/me', requireStaff, (req, res) => {
  const body: SessionResponse = { staff: req.staff! };
  res.json(body);
});
