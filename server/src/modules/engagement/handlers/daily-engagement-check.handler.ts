import { decideEngagementAction, missedDaysInARow, shiftIsoDate } from '@alcovia/shared/engagement-rules.ts';
import {
  ESCALATION_REASONS,
  JOB_STATUSES,
  JOB_TYPES,
  RECIPIENT_TYPES,
  TEMPLATE_KEYS,
} from '@alcovia/shared/statuses.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { ScheduledJob } from '#models/index.ts';
import { openEscalation } from '#modules/escalations/escalations.service.ts';
import type { SendNotificationPayload } from '#modules/notifications/send-payload.ts';
import type { JobHandler } from '#modules/scheduler/job-handler.ts';
import type { JobSpec } from '#modules/scheduler/job-spec.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import { listLoggedDates, listStudentsForDailyCheck } from '../engagement.repository.ts';
import { istDate, nextIstTime } from '../ist-dates.ts';
import { getStudyNudgePolicy } from '../study-nudge-policy.ts';

/**
 * DAILY_ENGAGEMENT_CHECK — every day at the policy's check time (default 7 PM IST), for every ACTIVE, not
 * paused student: count the days in a row without a study log and act
 * (decideEngagementAction): nudge the student, then the parent, then hand to
 * the CRO. One job, one query for all logs — it scales by students, not by
 * jobs. Each nudge is a normal send job keyed by student AND date, so a re-run
 * of the same day never nudges twice. Then it schedules tomorrow's run.
 */
export const dailyEngagementCheckHandler: JobHandler = async ({ job, now }) => {
  // Judge the day this check was FOR (its scheduled slot), not the moment it happens to run:
  // a check that runs late (worker down, clock jumped to the next morning) must not
  // count the next day as missed too — that would nudge the parent a day early.
  const checkedAt = job.run_at < now ? job.run_at : now;
  const today = istDate(checkedAt);
  const policy = await getStudyNudgePolicy();
  const students = await listStudentsForDailyCheck();
  const loggedDates = await listLoggedDates(
    students.map(student => student.id),
    shiftIsoDate(today, -30)
  );
  const counts = { nudge_student: 0, nudge_parent: 0, escalate: 0, none: 0 };
  const sends: JobSpec[] = [];

  for (const student of students) {
    const activeSince = istDate(student.onboarding_completed_at ?? student.current_stage_entered_at);
    const missedDays = missedDaysInARow({ loggedDates: loggedDates.get(student.id) ?? [], today, activeSince });
    const daysSinceAppActivity = student.last_active_at
      ? Math.floor((checkedAt.getTime() - new Date(student.last_active_at).getTime()) / 86_400_000)
      : null;
    const action = decideEngagementAction({ missedDays, daysSinceAppActivity, policy });
    counts[action.kind] += 1;

    if (action.kind === 'escalate') {
      await openEscalation({
        studentId: student.id,
        reason: ESCALATION_REASONS.REPEATED_INACTIVITY,
        context: { missedDays, daysSinceAppActivity, checkedOn: today },
      });
    } else if (action.kind !== 'none') {
      const toParent = action.kind === 'nudge_parent';
      const payload: SendNotificationPayload = {
        templateKey: toParent ? TEMPLATE_KEYS.STUDY_LOG_NUDGE_PARENT : TEMPLATE_KEYS.STUDY_LOG_NUDGE_STUDENT,
        recipientType: toParent ? RECIPIENT_TYPES.PARENT : RECIPIENT_TYPES.STUDENT,
        variables: { missed_days: missedDays },
      };
      sends.push({
        jobType: JOB_TYPES.SEND_NOTIFICATION,
        dedupeKey: `STUDY_LOG_NUDGE:student:${student.id}:${today}`,
        runAt: now,
        studentId: student.id,
        // Logged in the meantime? The nudge is still fine; but if the student left ACTIVE, skip it.
        expectedStudentStage: STAGES.ACTIVE,
        payload: payload as unknown as Record<string, unknown>,
      });
    }
  }

  await sequelize.transaction(t => scheduleJobs([...sends, nextDailyCheck(now, policy.check_time)], t));
  logger.info('engagement.daily_check', { today, students: students.length, ...counts });
  return {
    status: 'done',
    note: `Checked ${students.length} active student${students.length === 1 ? '' : 's'}: ${counts.nudge_student} reminded to log study, ${counts.nudge_parent} parent${counts.nudge_parent === 1 ? '' : 's'} told, ${counts.escalate} passed to the CRO.`,
  };
};

/** The next run at the policy's check time (today if still ahead, else tomorrow) — one job per IST date. */
export function nextDailyCheck(now: Date, checkTimeIst: string): JobSpec {
  const runAt = nextIstTime(now, checkTimeIst);
  return {
    jobType: JOB_TYPES.DAILY_ENGAGEMENT_CHECK,
    dedupeKey: `${JOB_TYPES.DAILY_ENGAGEMENT_CHECK}:${istDate(runAt)}`,
    runAt,
    studentId: null,
    expectedStudentStage: null,
  };
}

/** Worker start-up and every ~2 minutes: make sure the daily chain exists. */
export async function ensureDailyEngagementCheckScheduled(now: Date): Promise<void> {
  const waiting = await ScheduledJob.count({
    where: { job_type: JOB_TYPES.DAILY_ENGAGEMENT_CHECK, status: [JOB_STATUSES.PENDING, JOB_STATUSES.RUNNING] },
  });
  if (waiting > 0) return;
  const { check_time } = await getStudyNudgePolicy();
  // One job per IST date (its key). If the next slot's check already ran — the demo
  // clock was moved back after it — that key is taken: plan the following day instead,
  // or the chain would silently never come back.
  for (let day = 0; day < 3; day += 1) {
    const spec = nextDailyCheck(new Date(now.getTime() + day * 86_400_000), check_time);
    if ((await sequelize.transaction(t => scheduleJobs([spec], t))) > 0) return;
  }
}
