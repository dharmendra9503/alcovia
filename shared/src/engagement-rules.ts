/**
 * Stage 6 — ongoing nudges (Eraser section 07, A77). Pure functions: no
 * database, no clock, so the rule is easy to read and to test.
 *
 * Dates are IST calendar dates ("YYYY-MM-DD"): a study day is a local day.
 */

/** "2026-12-14" minus n days, as a date string (no timezone involved). */
export function shiftIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/**
 * How many days in a row, ending today, have no study log.
 * Days before the student became active don't count (they were still onboarding).
 */
export function missedDaysInARow(values: { loggedDates: string[]; today: string; activeSince: string }): number {
  const logged = new Set(values.loggedDates);
  let missed = 0;
  for (let date = values.today; date >= values.activeSince; date = shiftIsoDate(date, -1)) {
    if (logged.has(date)) break;
    missed += 1;
    if (missed > 60) break;
  }
  return missed;
}

export type EngagementAction =
  { kind: 'none' } | { kind: 'nudge_student' } | { kind: 'nudge_parent' } | { kind: 'escalate' };

/**
 * The daily 7 PM decision (A77):
 *   1 missed day            → nudge the student
 *   2 in a row              → nudge the parent
 *   3+ and no app activity  → hand to the CRO (REPEATED_INACTIVITY)
 *   3+ but using the app    → nudge the student again (they're around; a person isn't needed yet)
 */
export function decideEngagementAction(values: {
  missedDays: number;
  daysSinceAppActivity: number | null;
}): EngagementAction {
  const { missedDays, daysSinceAppActivity } = values;
  if (missedDays <= 0) return { kind: 'none' };
  if (missedDays === 1) return { kind: 'nudge_student' };
  if (missedDays === 2) return { kind: 'nudge_parent' };
  const inactiveInApp = daysSinceAppActivity === null || daysSinceAppActivity >= 3;
  return inactiveInApp ? { kind: 'escalate' } : { kind: 'nudge_student' };
}
