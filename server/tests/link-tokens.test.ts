import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deriveLinkToken, hashToken, isValidLinkToken } from '#core/token.ts';
import { buildAppLinkUrl } from '#modules/student-app/app-link.ts';

describe('signed link tokens (core/token.ts)', () => {
  it('derives the same token for the same row every time (so reminders reuse the link)', () => {
    assert.equal(deriveLinkToken('parent-form-link', 7), deriveLinkToken('parent-form-link', 7));
  });

  it('gives different tokens per row and per purpose', () => {
    assert.notEqual(deriveLinkToken('parent-form-link', 7), deriveLinkToken('parent-form-link', 8));
    assert.notEqual(deriveLinkToken('parent-form-link', 7), deriveLinkToken('app-download-link', 7));
  });

  it('accepts only the right token for the right student', () => {
    const token = deriveLinkToken('app-download-link', 4);
    assert.ok(isValidLinkToken('app-download-link', 4, token));
    assert.equal(isValidLinkToken('app-download-link', 5, token), false);
    assert.equal(isValidLinkToken('parent-form-link', 4, token), false);
    assert.equal(isValidLinkToken('app-download-link', 4, token.slice(0, -1)), false);
  });

  it('stores only a hash: the hash does not reveal the token', () => {
    const token = deriveLinkToken('parent-form-link', 7);
    assert.match(hashToken(token), /^[0-9a-f]{64}$/);
    assert.ok(!hashToken(token).includes(token));
  });

  it('builds the app link to our download page, not the APK', () => {
    assert.match(buildAppLinkUrl(4), /\/app\/4\/[A-Za-z0-9_-]{43}$/);
  });
});
