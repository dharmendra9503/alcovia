import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

import { SETTING_KEYS, type QuietHoursWindow } from '@alcovia/shared/settings.ts';
import type { RecipientType } from '@alcovia/shared/statuses.ts';

import { getSetting } from '#modules/settings/settings.service.ts';

/**
 * Quiet hours (Eraser sections 04 and 08).
 *
 * Two functions, two jobs:
 * - getQuietHoursFor(recipient): WHICH window applies to this person.
 *   Today: the global `quiet_hours` setting for everyone.
 *   Live change "quiet hours differ per parent" = change only this function.
 * - nextAllowedTime(time, window): pure maths. Moves a time into the window.
 *   Never reads settings, never reads the clock — easy to unit test.
 */

export interface QuietHoursRecipient {
  recipientType: RecipientType;
  /** Present when the recipient is a parent (for future per-parent windows). */
  parentId?: number | null;
}

export async function getQuietHoursFor(_recipient: QuietHoursRecipient): Promise<QuietHoursWindow> {
  return getSetting(SETTING_KEYS.QUIET_HOURS);
}

/** 'YYYY-MM-DD' + 1 day, without any timezone involved. */
function nextCalendarDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/**
 * Returns `time` if it is inside the allowed window, otherwise the start of the
 * next allowed window. The window is [start, end): a time exactly at `end` is
 * moved to the next day (A57).
 *
 *   window 08:00–20:00 IST
 *   15:30 IST → 15:30 IST (unchanged)
 *   22:00 IST → 08:00 IST next day
 *   06:10 IST → 08:00 IST same day
 *   20:00 IST → 08:00 IST next day
 */
export function nextAllowedTime(time: Date, window: QuietHoursWindow): Date {
  const local = formatInTimeZone(time, window.timezone, 'yyyy-MM-dd HH:mm');
  const [date, hourMinute] = local.split(' ');

  if (hourMinute >= window.start && hourMinute < window.end) return time;

  const targetDate = hourMinute >= window.end ? nextCalendarDay(date) : date;
  return fromZonedTime(`${targetDate}T${window.start}:00`, window.timezone);
}

/** True when `time` is inside the allowed window. */
export function isWithinAllowedHours(time: Date, window: QuietHoursWindow): boolean {
  return nextAllowedTime(time, window).getTime() === time.getTime();
}
