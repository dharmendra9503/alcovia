import type { Transaction } from 'sequelize';

import { STAFF_ROLES } from '@alcovia/shared/statuses.ts';

import { hashPassword } from '#core/password.ts';
import { StaffUser } from '#models/index.ts';

/**
 * Demo staff. All share the password below (v1: simple login, roles not
 * enforced — A79). Change it for any real deployment.
 */
export const DEMO_STAFF_PASSWORD = 'Alcovia@123';

const staff = [
  { name: 'Asha Admin', email: 'admin@alcovia.test', phone: '+919800000001', role: STAFF_ROLES.ADMIN },
  { name: 'Priya Sharma', email: 'priya.cro@alcovia.test', phone: '+919800000002', role: STAFF_ROLES.CRO },
  { name: 'Rohan Verma', email: 'rohan.cro@alcovia.test', phone: '+919800000003', role: STAFF_ROLES.CRO },
  { name: 'Anil Mentor', email: 'anil.mentor@alcovia.test', phone: '+919800000004', role: STAFF_ROLES.MENTOR },
];

export async function seed(transaction: Transaction): Promise<string> {
  const passwordHash = await hashPassword(DEMO_STAFF_PASSWORD);
  let created = 0;
  for (const person of staff) {
    const [, isNew] = await StaffUser.findOrCreate({
      where: { email: person.email },
      defaults: { ...person, password_hash: passwordHash },
      transaction,
    });
    if (isNew) created += 1;
  }
  return `staff_users: ${created} created`;
}
