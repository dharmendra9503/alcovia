import type { StudyNudgePolicy } from './settings.ts';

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
 * The daily study-log decision (A77). Numbers come from the admin setting
 * `study_nudge_policy` (defaults: 1 → student, 2 → parent, 3 → CRO):
 *   missed ≥ escalate_after_days AND no app use for inactive_in_app_days → hand to the CRO
 *   missed = nudge_parent_after_days                                    → tell the parent (once)
 *   missed ≥ nudge_student_after_days                                   → nudge the student
 * A student still opening the app past the CRO day gets another student nudge:
 * they're around and only forgetting to log — a person isn't needed yet.
 */
export function decideEngagementAction(values: {
  missedDays: number;
  daysSinceAppActivity: number | null;
  policy: StudyNudgePolicy;
}): EngagementAction {
  const { missedDays, daysSinceAppActivity, policy } = values;
  if (missedDays <= 0) return { kind: 'none' };
  const inactiveInApp = daysSinceAppActivity === null || daysSinceAppActivity >= policy.inactive_in_app_days;
  if (missedDays >= policy.escalate_after_days && inactiveInApp) return { kind: 'escalate' };
  if (missedDays === policy.nudge_parent_after_days) return { kind: 'nudge_parent' };
  if (missedDays >= policy.nudge_student_after_days) return { kind: 'nudge_student' };
  return { kind: 'none' };
}
