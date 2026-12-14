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

/** When the daily check runs (A77). */
export const DAILY_CHECK_TIME_IST = '19:00';

/**
 * DAILY_ENGAGEMENT_CHECK — every day at 7 PM IST, for every ACTIVE, not
 * paused student: count the days in a row without a study log and act
 * (decideEngagementAction): nudge the student, then the parent, then hand to
 * the CRO. One job, one query for all logs — it scales by students, not by
 * jobs. Each nudge is a normal send job keyed by student AND date, so a re-run
 * of the same day never nudges twice. Then it schedules tomorrow's run.
 */
export const dailyEngagementCheckHandler: JobHandler = async ({ job, now }) => {
  // Judge the day this check was FOR (its 7 PM slot), not the moment it happens to run:
  // a check that runs late (worker down, clock jumped to the next morning) must not
  // count the next day as missed too — that would nudge the parent a day early.
  const checkedAt = job.run_at < now ? job.run_at : now;
  const today = istDate(checkedAt);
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
    const action = decideEngagementAction({ missedDays, daysSinceAppActivity });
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

  await sequelize.transaction(t => scheduleJobs([...sends, nextDailyCheck(now)], t));
  logger.info('engagement.daily_check', { today, students: students.length, ...counts });
  return {
    status: 'done',
    note: `${students.length} checked · ${counts.nudge_student} reminded · ${counts.nudge_parent} parents told · ${counts.escalate} to CRO`,
  };
};

/** Tomorrow's (or today's, if before 7 PM) run — one job per IST date. */
export function nextDailyCheck(now: Date): JobSpec {
  const runAt = nextIstTime(now, DAILY_CHECK_TIME_IST);
  return {
    jobType: JOB_TYPES.DAILY_ENGAGEMENT_CHECK,
    dedupeKey: `${JOB_TYPES.DAILY_ENGAGEMENT_CHECK}:${istDate(runAt)}`,
    runAt,
    studentId: null,
    expectedStudentStage: null,
  };
}

/** Worker start-up: make sure the daily chain exists. */
export async function ensureDailyEngagementCheckScheduled(now: Date): Promise<void> {
  const waiting = await ScheduledJob.count({
    where: { job_type: JOB_TYPES.DAILY_ENGAGEMENT_CHECK, status: [JOB_STATUSES.PENDING, JOB_STATUSES.RUNNING] },
  });
  if (waiting === 0) await sequelize.transaction(t => scheduleJobs([nextDailyCheck(now)], t));
}
