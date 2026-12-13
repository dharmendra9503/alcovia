import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { likeContains, sqlUtc } from '#database/sql.ts';

describe('raw SQL helpers (database/sql.ts)', () => {
  it('sqlUtc writes UTC, whatever the machine timezone is', () => {
    assert.equal(sqlUtc(new Date('2026-12-13T17:30:05.120Z')), '2026-12-13 17:30:05.120');
  });

  it('likeContains treats % and _ in a search as plain text', () => {
    assert.equal(likeContains('Meera'), '%Meera%');
    assert.equal(likeContains('50%_off'), '%50\\%\\_off%');
  });
});
