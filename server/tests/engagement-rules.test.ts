import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decideEngagementAction, missedDaysInARow, shiftIsoDate } from '@alcovia/shared/engagement-rules.ts';

describe('missedDaysInARow (engagement-rules.ts)', () => {
  const activeSince = '2026-12-01';

  it('is 0 when today is logged', () => {
    assert.equal(missedDaysInARow({ loggedDates: ['2026-12-14'], today: '2026-12-14', activeSince }), 0);
  });

  it('counts back to the last logged day', () => {
    assert.equal(missedDaysInARow({ loggedDates: ['2026-12-11'], today: '2026-12-14', activeSince }), 3);
    assert.equal(missedDaysInARow({ loggedDates: ['2026-12-13'], today: '2026-12-14', activeSince }), 1);
  });

  it('does not count days before the student became active', () => {
    assert.equal(missedDaysInARow({ loggedDates: [], today: '2026-12-14', activeSince: '2026-12-13' }), 2);
  });

  it('shifts dates across months and years', () => {
    assert.equal(shiftIsoDate('2027-01-01', -1), '2026-12-31');
    assert.equal(shiftIsoDate('2026-02-28', 1), '2026-03-01');
  });
});

describe('decideEngagementAction (A77)', () => {
  it('nudges the student, then the parent, then hands to the CRO', () => {
    assert.deepEqual(decideEngagementAction({ missedDays: 0, daysSinceAppActivity: 0 }), { kind: 'none' });
    assert.deepEqual(decideEngagementAction({ missedDays: 1, daysSinceAppActivity: 1 }), { kind: 'nudge_student' });
    assert.deepEqual(decideEngagementAction({ missedDays: 2, daysSinceAppActivity: 2 }), { kind: 'nudge_parent' });
    assert.deepEqual(decideEngagementAction({ missedDays: 3, daysSinceAppActivity: 3 }), { kind: 'escalate' });
    assert.deepEqual(decideEngagementAction({ missedDays: 5, daysSinceAppActivity: null }), { kind: 'escalate' });
  });

  it('does not escalate a student who still uses the app daily', () => {
    assert.deepEqual(decideEngagementAction({ missedDays: 4, daysSinceAppActivity: 0 }), { kind: 'nudge_student' });
  });
});
