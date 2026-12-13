import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizeIndianMobile } from '#core/phone.ts';

describe('normalizeIndianMobile (core/phone.ts)', () => {
  it('turns the common ways of writing a number into +91XXXXXXXXXX', () => {
    for (const input of [
      '9876543210',
      '98765 43210',
      '+91 98765-43210',
      '919876543210',
      '09876543210',
      '(+91) 98765.43210',
    ]) {
      assert.equal(normalizeIndianMobile(input), '+919876543210', input);
    }
  });

  it('rejects numbers that are not Indian mobiles', () => {
    for (const input of ['12345', '5876543210', '+1 415 555 0100', 'abc9876543210', '', null, undefined]) {
      assert.equal(normalizeIndianMobile(input), null, String(input));
    }
  });
});
