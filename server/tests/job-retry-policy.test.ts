import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decideAfterJobError } from '#modules/scheduler/job-retry-policy.ts';

const now = new Date('2026-12-14T06:00:00Z');

describe('decideAfterJobError (scheduler/job-retry-policy.ts)', () => {
  it('retries after 1, 2, 4 minutes while attempts remain', () => {
    assert.deepEqual(decideAfterJobError(1, 4, now), { action: 'retry', runAt: new Date('2026-12-14T06:01:00Z') });
    assert.deepEqual(decideAfterJobError(2, 4, now), { action: 'retry', runAt: new Date('2026-12-14T06:02:00Z') });
    assert.deepEqual(decideAfterJobError(3, 4, now), { action: 'retry', runAt: new Date('2026-12-14T06:04:00Z') });
  });

  it('gives up when the last attempt failed', () => {
    assert.deepEqual(decideAfterJobError(3, 3, now), { action: 'fail' });
  });
});
