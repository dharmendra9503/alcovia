import { addMinutes } from 'date-fns';

import type { Channel } from '@alcovia/shared/statuses.ts';

/**
 * The sending rules as pure functions (no database, no clock): which channel,
 * retry or fall back, and the 8 AM spread. Unit-tested in tests/send-decisions.test.ts.
 */

/** First channel from `startIndex` on that can be used for this person. */
export function pickChannel(
  order: Channel[],
  startIndex: number,
  isUsable: (channel: Channel) => boolean
): { channel: Channel; index: number } | null {
  for (let index = startIndex; index < order.length; index += 1) {
    if (isUsable(order[index])) return { channel: order[index], index };
  }
  return null;
}

/**
 * After a failed send (A22, A64):
 * - temporary error and retries left → retry the SAME channel after 1, 5, 15 min;
 * - permanent error, or retries used up → fall back to the NEXT channel now.
 */
export function decideAfterSendFailure(values: {
  attempt: number;
  retryDelaysMinutes: number[];
  isPermanent: boolean;
  now: Date;
}): { action: 'retry'; runAt: Date; nextAttempt: number } | { action: 'fallback' } {
  const { attempt, retryDelaysMinutes, isPermanent, now } = values;
  if (!isPermanent && attempt <= retryDelaysMinutes.length) {
    return { action: 'retry', runAt: addMinutes(now, retryDelaysMinutes[attempt - 1]), nextAttempt: attempt + 1 };
  }
  return { action: 'fallback' };
}

/**
 * A57: messages held overnight would all go at exactly 08:00 and hit the
 * providers' rate limits together. Each job gets a 0–30 minute offset, the
 * same every time for the same job (so a re-run lands on the same minute).
 */
export function morningSpreadMinutes(jobId: number): number {
  return (jobId * 7919) % 31;
}
