import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { Op } from 'sequelize';

import type { ClockState } from '@alcovia/shared/api-types.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { JOB_STATUSES, JOB_TYPES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { ScheduledJob } from '#models/index.ts';
import { setSetting } from '#modules/settings/settings.service.ts';

/**
 * Fast-forward for the demo (test mode). Only `test_clock_offset_seconds`
 * changes; the worker picks the new time up on its next tick and runs whatever
 * became due — exactly as if the time had really passed. Nothing is skipped
 * and no job is edited.
 */
const IST = 'Asia/Kolkata';

/** The next job still in the future (app time). Jobs already due are the worker's, not a jump target. */
async function nextJobAt(): Promise<Date | null> {
  const job = await ScheduledJob.findOne({
    where: {
      status: JOB_STATUSES.PENDING,
      run_at: { [Op.gt]: clock.now() },
      // The 5-minute recovery job is always next; it is not interesting to jump to.
      job_type: { [Op.ne]: JOB_TYPES.RECOVER_STUCK_SENDS },
    },
    order: [['run_at', 'ASC']],
  });
  return job?.run_at ?? null;
}

export async function getClockState(): Promise<ClockState> {
  const now = clock.now();
  const next = await nextJobAt();
  return {
    offsetSeconds: clock.offsetSeconds(),
    appTimeUtc: now.toISOString(),
    appTimeIst: formatInTimeZone(now, IST, "EEE dd MMM, HH:mm 'IST'"),
    nextJobAt: next ? next.toISOString() : null,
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
  const next = await nextJobAt();
  const now = clock.now();
  if (!next || next <= now) return getClockState();
  return setOffset(clock.offsetSeconds() + (next.getTime() - now.getTime()) / 1000 + 1, staffId);
}

export function resetClock(staffId: number) {
  return setOffset(0, staffId);
}
