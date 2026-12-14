import { JOB_TYPES, type RecipientType } from '@alcovia/shared/statuses.ts';
import type { Stage } from '@alcovia/shared/stages.ts';
import { peopleList } from '@alcovia/shared/plain-words.ts';

import sequelize from '#database/index.ts';
import { findOpenEscalation } from '#modules/escalations/escalations.repository.ts';
import { openEscalation } from '#modules/escalations/escalations.service.ts';
import type { SendNotificationPayload } from '#modules/notifications/send-payload.ts';

import type { JobHandler } from '../job-handler.ts';
import type { JobSpec } from '../job-spec.ts';
import { ESCALATION_REASON_FOR_STAGE, MAIN_RECIPIENT, nextReminderJob, reminderTemplateFor } from '../reminder-plan.ts';
import { getReminderPolicy } from '../reminder-policy.ts';
import { scheduleJobs } from '../scheduler.repository.ts';

/**
 * STAGE_REMINDER — reminder N for a student still waiting in a stage (Eraser 04).
 *
 * It sends nothing itself: it creates one send job per recipient, and each
 * applies quiet hours for its own person (A56). The send to the stage's main
 * recipient carries "schedule reminder N+1", so the interval counts from the
 * real send time (A56). When N is past max_reminders, the reminders have run
 * out: open a CRO escalation instead (A73) — reminders then stop (A74).
 */
export const stageReminderHandler: JobHandler = async ({ job, student, now }) => {
  if (!student) return { status: 'skipped', reason: 'Skipped: student not found.' };
  const { stage, reminderNumber } = job.job_payload as { stage: Stage; reminderNumber: number };
  const policy = await getReminderPolicy(stage);
  if (!policy)
    return { status: 'skipped', reason: 'Skipped: reminders are turned off for this step (Settings → Reminders).' };

  const reason = ESCALATION_REASON_FOR_STAGE[stage];
  if (reason && (await sequelize.transaction(t => findOpenEscalation(student.id, reason, t)))) {
    return {
      status: 'skipped',
      reason: 'Skipped: the CRO is already handling this student, so no more automatic reminders.',
    };
  }

  if (reminderNumber > policy.max_reminders) {
    if (!reason) return { status: 'done', note: 'All reminders have been sent.' };
    const { created } = await openEscalation({
      studentId: student.id,
      reason,
      context: { remindersSent: policy.max_reminders, intervalHours: policy.interval_hours },
    });
    return {
      status: 'done',
      note: created
        ? `No reply after ${policy.max_reminders} reminders. The CRO has been alerted to step in.`
        : `No reply after ${policy.max_reminders} reminders. The CRO had already been alerted.`,
    };
  }

  const mainRecipient = MAIN_RECIPIENT[stage];
  const sends: JobSpec[] = [];
  for (const recipientType of policy.recipients as RecipientType[]) {
    const templateKey = reminderTemplateFor(stage, recipientType);
    if (!templateKey) continue;
    const payload: SendNotificationPayload = {
      templateKey,
      recipientType,
      variables: { reminder_number: reminderNumber },
      ...(recipientType === mainRecipient
        ? { afterSend: { scheduleReminder: { stage, reminderNumber: reminderNumber + 1 } } }
        : {}),
    };
    sends.push({
      jobType: JOB_TYPES.SEND_NOTIFICATION,
      dedupeKey: `${job.dedupe_key}|${recipientType}`,
      runAt: now,
      studentId: student.id,
      expectedStudentStage: stage,
      payload: payload as unknown as Record<string, unknown>,
    });
  }

  // If an admin removed the main recipient from the policy, keep the chain going from now.
  const chainFromHere =
    !mainRecipient || !(policy.recipients as RecipientType[]).includes(mainRecipient)
      ? [
          nextReminderJob({
            studentId: student.id,
            stage,
            reminderNumber: reminderNumber + 1,
            from: now,
            intervalHours: policy.interval_hours,
          }),
        ]
      : [];

  await sequelize.transaction(t => scheduleJobs([...sends, ...chainFromHere], t));
  return {
    status: 'done',
    note: `Created reminder messages for ${peopleList(sends.map(send => (send.payload as { recipientType: string }).recipientType))}. Each one is listed separately with its own send time.`,
  };
};
