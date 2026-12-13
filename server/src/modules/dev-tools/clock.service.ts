import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { Op } from 'sequelize';

import type { ClockState } from '@alcovia/shared/api-types.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { STAGE_LABELS, type Stage } from '@alcovia/shared/stages.ts';
import { JOB_STATUSES, JOB_TYPES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { ScheduledJob, Student } from '#models/index.ts';
import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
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

/** What a job will do, in plain words for the clock bar. */
function describeJob(job: ScheduledJobModel): string {
  const payload = (job.job_payload ?? {}) as {
    stage?: Stage;
    reminderNumber?: number;
    templateKey?: string;
    recipientType?: string;
    attempt?: number;
  };
  const to = payload.recipientType ? payload.recipientType.toLowerCase() : 'someone';
  switch (job.job_type) {
    case JOB_TYPES.STAGE_REMINDER:
      return `reminder ${payload.reminderNumber ?? ''} (${payload.stage ? STAGE_LABELS[payload.stage] : 'stage'})`;
    case JOB_TYPES.SEND_NOTIFICATION:
      return `message to ${to}: ${payload.templateKey ?? ''}`;
    case JOB_TYPES.RETRY_NOTIFICATION:
      return `retry ${payload.attempt ?? ''} of message to ${to}: ${payload.templateKey ?? ''}`;
    case JOB_TYPES.SEND_PARENT_FORM_LINK:
      return 'send the parent form link';
    case JOB_TYPES.SEND_APP_LINK:
      return 'send the app link';
    default:
      return job.job_type.toLowerCase().replaceAll('_', ' ');
  }
}

export async function getClockState(): Promise<ClockState> {
  const now = clock.now();
  const next = await findNextJob();
  const studentName = (next as (ScheduledJobModel & { student?: { name: string } | null }) | null)?.student?.name;
  return {
    offsetSeconds: clock.offsetSeconds(),
    appTimeUtc: now.toISOString(),
    appTimeIst: formatInTimeZone(now, IST, "EEE dd MMM, HH:mm 'IST'"),
    nextJob: next
      ? { at: next.run_at.toISOString(), studentName: studentName ?? null, description: describeJob(next) }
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

export function resetClock(staffId: number) {
  return setOffset(0, staffId);
}
