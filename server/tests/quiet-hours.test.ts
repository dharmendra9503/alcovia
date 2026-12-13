import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { QuietHoursWindow } from '@alcovia/shared/settings.ts';

import { isWithinAllowedHours, nextAllowedTime } from '#core/quiet-hours.ts';

/** Builds a UTC Date from an IST wall-clock time (IST = UTC + 5:30). */
const ist = (isoLocal: string) => new Date(`${isoLocal}+05:30`);

const DEFAULT_WINDOW: QuietHoursWindow = { start: '08:00', end: '20:00', timezone: 'Asia/Kolkata' };

describe('nextAllowedTime (default window 08:00–20:00 IST)', () => {
  it('keeps a time inside the window', () => {
    const time = ist('2026-12-14T15:30:00');
    assert.equal(nextAllowedTime(time, DEFAULT_WINDOW).toISOString(), time.toISOString());
  });

  it('moves 22:00 to 08:00 the next day (the demo case)', () => {
    assert.equal(
      nextAllowedTime(ist('2026-12-13T22:00:00'), DEFAULT_WINDOW).toISOString(),
      ist('2026-12-14T08:00:00').toISOString()
    );
  });

  it('moves an early-morning time to 08:00 the same day', () => {
    assert.equal(
      nextAllowedTime(ist('2026-12-14T06:10:00'), DEFAULT_WINDOW).toISOString(),
      ist('2026-12-14T08:00:00').toISOString()
    );
  });

  it('treats exactly 20:00 as outside (moved to next morning)', () => {
    assert.equal(
      nextAllowedTime(ist('2026-12-14T20:00:00'), DEFAULT_WINDOW).toISOString(),
      ist('2026-12-15T08:00:00').toISOString()
    );
  });

  it('treats exactly 08:00 and 19:59 as inside', () => {
    assert.ok(isWithinAllowedHours(ist('2026-12-14T08:00:00'), DEFAULT_WINDOW));
    assert.ok(isWithinAllowedHours(ist('2026-12-14T19:59:00'), DEFAULT_WINDOW));
  });

  it('crosses month and year ends correctly', () => {
    assert.equal(
      nextAllowedTime(ist('2026-12-31T23:30:00'), DEFAULT_WINDOW).toISOString(),
      ist('2027-01-01T08:00:00').toISOString()
    );
  });

  it('works whatever the server timezone is (input and output are UTC instants)', () => {
    // 22:00 IST = 16:30 UTC; expected 08:00 IST next day = 02:30 UTC.
    const result = nextAllowedTime(new Date('2026-12-13T16:30:00Z'), DEFAULT_WINDOW);
    assert.equal(result.toISOString(), '2026-12-14T02:30:00.000Z');
  });

  it('respects a different window (e.g. a future per-parent 10:00–18:00)', () => {
    const window: QuietHoursWindow = { start: '10:00', end: '18:00', timezone: 'Asia/Kolkata' };
    assert.equal(
      nextAllowedTime(ist('2026-12-14T19:00:00'), window).toISOString(),
      ist('2026-12-15T10:00:00').toISOString()
    );
  });
});
