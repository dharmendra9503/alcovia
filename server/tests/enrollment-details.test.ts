import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cleanEnrollmentDetails } from '#modules/enrollment/enrollment.service.ts';

describe('cleanEnrollmentDetails (enrollment.service.ts)', () => {
  it('normalises names, phone and email', () => {
    const { details, problems } = cleanEnrollmentDetails({
      parentName: '  Meera   Iyer ',
      parentPhone: '98765 43210',
      parentEmail: ' Meera@Example.com ',
      studentName: 'Aarav  Iyer',
    });
    assert.deepEqual(problems, []);
    assert.deepEqual(details, {
      parentName: 'Meera Iyer',
      parentPhone: '+919876543210',
      parentEmail: 'meera@example.com',
      studentName: 'Aarav Iyer',
    });
  });

  it('email is optional', () => {
    const { details } = cleanEnrollmentDetails({
      parentName: 'Meera',
      parentPhone: '9876543210',
      parentEmail: null,
      studentName: 'Aarav',
    });
    assert.equal(details?.parentEmail, null);
  });

  it('lists every problem so staff can fix the record', () => {
    const { details, problems } = cleanEnrollmentDetails({
      parentName: '',
      parentPhone: '123',
      parentEmail: 'not-an-email',
      studentName: '',
    });
    assert.equal(details, undefined);
    assert.equal(problems.length, 4);
  });
});
