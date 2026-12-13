import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decideAfterSendFailure, morningSpreadMinutes, pickChannel } from '#modules/notifications/send-decisions.ts';

const order = ['WHATSAPP', 'SMS', 'EMAIL'] as const;
const now = new Date('2026-12-14T06:00:00Z');

describe('pickChannel', () => {
  it('takes the first usable channel from the start index', () => {
    assert.deepEqual(
      pickChannel([...order], 0, () => true),
      { channel: 'WHATSAPP', index: 0 }
    );
    assert.deepEqual(
      pickChannel([...order], 1, () => true),
      { channel: 'SMS', index: 1 }
    );
  });

  it('skips channels this person cannot get (no email, invalid number…)', () => {
    assert.deepEqual(
      pickChannel([...order], 0, channel => channel === 'EMAIL'),
      { channel: 'EMAIL', index: 2 }
    );
  });

  it('returns null when nothing is left', () => {
    assert.equal(
      pickChannel([...order], 3, () => true),
      null
    );
    assert.equal(
      pickChannel([...order], 0, () => false),
      null
    );
  });
});

describe('decideAfterSendFailure', () => {
  const delays = [1, 5, 15];

  it('retries a temporary failure on the same channel after 1, 5, 15 minutes', () => {
    assert.deepEqual(decideAfterSendFailure({ attempt: 1, retryDelaysMinutes: delays, isPermanent: false, now }), {
      action: 'retry',
      runAt: new Date('2026-12-14T06:01:00Z'),
      nextAttempt: 2,
    });
    assert.deepEqual(decideAfterSendFailure({ attempt: 3, retryDelaysMinutes: delays, isPermanent: false, now }), {
      action: 'retry',
      runAt: new Date('2026-12-14T06:15:00Z'),
      nextAttempt: 4,
    });
  });

  it('falls back once retries are used up', () => {
    assert.deepEqual(decideAfterSendFailure({ attempt: 4, retryDelaysMinutes: delays, isPermanent: false, now }), {
      action: 'fallback',
    });
  });

  it('falls back at once on a permanent failure (no point retrying a wrong number)', () => {
    assert.deepEqual(decideAfterSendFailure({ attempt: 1, retryDelaysMinutes: delays, isPermanent: true, now }), {
      action: 'fallback',
    });
  });
});

describe('morningSpreadMinutes', () => {
  it('is between 0 and 30 and stable for a job', () => {
    for (let id = 1; id < 200; id += 1) {
      const minutes = morningSpreadMinutes(id);
      assert.ok(minutes >= 0 && minutes <= 30);
      assert.equal(minutes, morningSpreadMinutes(id));
    }
  });
});
