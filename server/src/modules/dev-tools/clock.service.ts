import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { Op } from 'sequelize';

import type { ClockState } from '@alcovia/shared/api-types.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { describeJob } from '@alcovia/shared/plain-words.ts';
import { JOB_STATUSES, JOB_TYPES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { ScheduledJob, Student } from '#models/index.ts';
import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
import { ensureDailyEngagementCheckScheduled } from '#modules/engagement/handlers/daily-engagement-check.handler.ts';
import { ensureRecoverStuckSendsScheduled } from '#modules/notifications/handlers/recover-stuck-sends.handler.ts';
import { cancelPendingJobsAfter, releaseDedupeKeysAfter } from '#modules/scheduler/scheduler.repository.ts';
import { setSetting } from '#modules/settings/settings.service.ts';

/**
 * Fast-forward for the demo (test mode). Only `test_clock_offset_seconds`
 * changes; the worker picks the new time up on its next tick and runs whatever
 * became due — exactly as if the time had really passed. Nothing is skipped
 * and no job is edited.
 */
const IST = 'Asia/Kolkata';

/** The next job still in the future (app time), for any student. Jobs already due are the worker's. */
async function findNextJob() {
  return ScheduledJob.findOne({
    where: {
      status: JOB_STATUSES.PENDING,
      run_at: { [Op.gt]: clock.now() },
      // The 5-minute recovery job is always next; it is not interesting to jump to.
      job_type: { [Op.ne]: JOB_TYPES.RECOVER_STUCK_SENDS },
    },
    include: [{ model: Student, as: 'student', attributes: ['id', 'name'] }],
    order: [
      ['run_at', 'ASC'],
      ['id', 'ASC'],
    ],
  });
}

export async function getClockState(): Promise<ClockState> {
  const now = clock.now();
  const next = await findNextJob();
  const studentName = (next as (ScheduledJobModel & { student?: { name: string } | null }) | null)?.student?.name;
  return {
    offsetSeconds: clock.offsetSeconds(),
    appTimeUtc: now.toISOString(),
    appTimeIst: formatInTimeZone(now, IST, "EEE dd MMM, HH:mm:ss 'IST'"),
    nextJob: next
      ? {
          at: next.run_at.toISOString(),
          studentName: studentName ?? null,
          description: describeJob(next.job_type, next.job_payload),
        }
      : null,
  };
}

async function setOffset(seconds: number, staffId: number): Promise<ClockState> {
  const offset = Math.max(0, Math.round(seconds));
  await setSetting(SETTING_KEYS.TEST_CLOCK_OFFSET_SECONDS, offset, staffId);
  clock.setOffsetSeconds(offset);
  return getClockState();
}

export function advanceClockByHours(hours: number, staffId: number) {
  return setOffset(clock.offsetSeconds() + hours * 3600, staffId);
}

/** Jump to the next 08:00 IST — the moment held messages go out. */
export function advanceClockToNextMorning(staffId: number) {
  const now = clock.now();
  const today = formatInTimeZone(now, IST, 'yyyy-MM-dd');
  let target = fromZonedTime(`${today}T08:00:00`, IST);
  if (target <= now) target = new Date(target.getTime() + 86_400_000);
  return setOffset(clock.offsetSeconds() + (target.getTime() - now.getTime()) / 1000, staffId);
}

/** Jump to just after the next waiting job is due. */
export async function advanceClockToNextJob(staffId: number) {
  const next = (await findNextJob())?.run_at;
  const now = clock.now();
  if (!next || next <= now) return getClockState();
  return setOffset(clock.offsetSeconds() + (next.getTime() - now.getTime()) / 1000 + 1, staffId);
}

/**
 * Back to real time. Recurring system jobs (daily study check, stuck-send check)
 * planned while the clock was fast-forwarded would otherwise wait days ahead —
 * no study check would run until then. Move them back to the right time.
 */
export async function resetClock(staffId: number) {
  await setOffset(0, staffId);
  const now = clock.now();
  const recurring = [JOB_TYPES.DAILY_ENGAGEMENT_CHECK, JOB_TYPES.RECOVER_STUCK_SENDS];
  // 1. Waiting runs planned too far ahead → cancelled.
  await cancelPendingJobsAfter(
    recurring,
    new Date(now.getTime() + 86_400_000 + 60_000),
    'Cancelled: the demo clock was reset, so this was planned again for the right time.'
  );
  // 2. Runs that already happened in the fast-forwarded future give their date keys back.
  await releaseDedupeKeysAfter(recurring, now);
  // 3. Plan the next ones from real time.
  await ensureRecoverStuckSendsScheduled(now);
  await ensureDailyEngagementCheckScheduled(now);
  return getClockState();
}
