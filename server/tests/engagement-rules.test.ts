import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decideEngagementAction, missedDaysInARow, shiftIsoDate } from '@alcovia/shared/engagement-rules.ts';
import { DEFAULT_SETTINGS } from '@alcovia/shared/settings.ts';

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
  const policy = DEFAULT_SETTINGS.study_nudge_policy;
  const decide = (missedDays: number, daysSinceAppActivity: number | null, p = policy) =>
    decideEngagementAction({ missedDays, daysSinceAppActivity, policy: p }).kind;

  it('with the defaults: student, then parent, then the CRO', () => {
    assert.equal(decide(0, 0), 'none');
    assert.equal(decide(1, 1), 'nudge_student');
    assert.equal(decide(2, 2), 'nudge_parent');
    assert.equal(decide(3, 3), 'escalate');
    assert.equal(decide(5, null), 'escalate');
  });

  it('does not escalate a student who still opens the app — nudges them again', () => {
    assert.equal(decide(4, 0), 'nudge_student');
  });

  it('follows the admin setting (Settings → Study nudges)', () => {
    const relaxed = { ...policy, nudge_student_after_days: 2, nudge_parent_after_days: 4, escalate_after_days: 7 };
    assert.equal(decide(1, 1, relaxed), 'none', 'no nudge before the student day');
    assert.equal(decide(2, 2, relaxed), 'nudge_student');
    assert.equal(decide(3, 3, relaxed), 'nudge_student', 'between the student and parent days');
    assert.equal(decide(4, 4, relaxed), 'nudge_parent');
    assert.equal(decide(6, 6, relaxed), 'nudge_student', 'parent told once; student until the CRO day');
    assert.equal(decide(7, 7, relaxed), 'escalate');
  });

  it('uses the configured "not using the app" days', () => {
    const strict = { ...policy, inactive_in_app_days: 1 };
    assert.equal(decide(3, 1, strict), 'escalate');
    assert.equal(decide(3, 0, strict), 'nudge_student');
  });
});
