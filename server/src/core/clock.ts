import { config } from '#config/env.config.ts';

/**
 * The ONLY source of "now" for business logic. Never call `new Date()` /
 * `Date.now()` for scheduling, quiet hours or stage times — call clock.now().
 *
 * In test mode, clock.now() = real time + an offset (system_settings
 * `test_clock_offset_seconds`). The admin panel's fast-forward buttons only
 * change that offset; the worker then runs whatever became due, exactly as in
 * real life. In production the offset is always 0.
 *
 * now() is synchronous, so the offset is cached in memory. The API refreshes
 * it on every request and the worker on every poll tick (refreshClock()).
 */

let offsetSeconds = 0;

export const clock = {
  now(): Date {
    return new Date(Date.now() + offsetSeconds * 1000);
  },

  /** Real wall-clock time, ignoring the test offset (for logs and created_at only). */
  realNow(): Date {
    return new Date();
  },

  offsetSeconds(): number {
    return offsetSeconds;
  },

  /** Used by refreshClock() and by tests. Ignored outside test mode. */
  setOffsetSeconds(seconds: number): void {
    offsetSeconds = config.get('TEST_MODE') ? seconds : 0;
  },
};
