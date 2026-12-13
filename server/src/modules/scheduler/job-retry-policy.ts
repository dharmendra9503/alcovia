import { addMinutes } from 'date-fns';

/**
 * What to do when a handler THROWS (an unexpected error, not a failed send —
 * failed sends have their own retry rules in the notification sender).
 *
 * Retry after 1, 2, 4… minutes until max_attempts is used up, then give up
 * (FAILED shows in Needs attention). Pure: easy to test.
 */
export function decideAfterJobError(
  attemptCount: number,
  maxAttempts: number,
  now: Date
): { action: 'retry'; runAt: Date } | { action: 'fail' } {
  if (attemptCount >= maxAttempts) return { action: 'fail' };
  return { action: 'retry', runAt: addMinutes(now, 2 ** Math.max(0, attemptCount - 1)) };
}
