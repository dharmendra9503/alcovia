import jwt from 'jsonwebtoken';

import type { StaffSummary } from '@alcovia/shared/api-types.ts';

import { config } from '#config/env.config.ts';
import { unauthorized } from '#core/errors.ts';
import { hashPassword, verifyPassword } from '#core/password.ts';
import type { StaffUserModel } from '#models/StaffUser.ts';

import { findActiveStaffByEmail, findActiveStaffById } from './auth.repository.ts';

/**
 * Simple staff login (A10, A79): email + password → a signed token in an
 * httpOnly cookie. Roles are returned but not enforced in v1.
 *
 * The token holds only the staff id. Every request re-loads the staff row, so
 * deactivating someone (is_active = 0) locks them out at once.
 */

export const SESSION_COOKIE_NAME = 'alcovia_staff_session';

const INVALID_LOGIN_MESSAGE = 'Email or password is incorrect.';

// Used when the email is unknown, so a wrong email takes as long as a wrong
// password and the response time does not reveal which emails exist.
const dummyPasswordHash = hashPassword('not-a-real-password');

export function toStaffSummary(staff: StaffUserModel): StaffSummary {
  return { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
}

export async function login(
  email: string,
  password: string
): Promise<{ staff: StaffSummary; token: string; expiresAt: Date }> {
  const staff = await findActiveStaffByEmail(email.trim().toLowerCase());
  const isValid = await verifyPassword(password, staff?.password_hash ?? (await dummyPasswordHash));
  if (!staff || !isValid) throw unauthorized(INVALID_LOGIN_MESSAGE);

  const token = jwt.sign({ sub: String(staff.id) }, config.get('ACCESS_TOKEN_SECRET'), {
    expiresIn: config.get('ACCESS_TOKEN_EXPIRES_IN') as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { staff: toStaffSummary(staff), token, expiresAt: new Date(exp * 1000) };
}

/** Returns the staff member for a session token, or null if the token is missing, invalid or expired. */
export async function getStaffFromToken(token: string | null): Promise<StaffSummary | null> {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.get('ACCESS_TOKEN_SECRET'), { algorithms: ['HS256'] });
    const staffId = Number(typeof payload === 'object' ? payload.sub : NaN);
    if (!Number.isInteger(staffId)) return null;
    const staff = await findActiveStaffById(staffId);
    return staff ? toStaffSummary(staff) : null;
  } catch {
    return null;
  }
}
