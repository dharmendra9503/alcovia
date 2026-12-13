import type { Transaction } from 'sequelize';

import { ENROLLMENT_SOURCE_CODES, ENROLLMENT_SOURCE_TYPES } from '@alcovia/shared/statuses.ts';

import { EnrollmentSource } from '#models/index.ts';

/** Adding a new payment gateway later = one more row here (plus its webhook handler). */
const sources = [
  { code: ENROLLMENT_SOURCE_CODES.RAZORPAY, display_name: 'Razorpay', source_type: ENROLLMENT_SOURCE_TYPES.PAYMENT },
  {
    code: ENROLLMENT_SOURCE_CODES.ADMIN_TRIAL,
    display_name: 'Admin trial',
    source_type: ENROLLMENT_SOURCE_TYPES.TRIAL,
  },
];

export async function seed(transaction: Transaction): Promise<string> {
  let created = 0;
  for (const source of sources) {
    const [, isNew] = await EnrollmentSource.findOrCreate({
      where: { code: source.code },
      defaults: source,
      transaction,
    });
    if (isNew) created += 1;
  }
  return `enrollment_sources: ${created} created`;
}
