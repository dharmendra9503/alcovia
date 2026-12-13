import sequelize from '#database/index.ts';
import type { StudentModel } from '#models/Student.ts';
import { nextReminderJob } from '#modules/scheduler/reminder-plan.ts';
import { getReminderPolicy } from '#modules/scheduler/reminder-policy.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import type { SendNotificationPayload } from './send-payload.ts';

/**
 * Runs once a message is accepted by the provider.
 * Stage reminders: the next reminder is scheduled one interval after THIS
 * real send time (A56) — a link held overnight and sent at 08:10 gets its
 * reminder at 12:10, not at 04:00. The job key makes it happen once even if
 * the phone and email parts are both accepted.
 */
export async function runAfterSend(values: {
  payload: SendNotificationPayload;
  student: StudentModel;
  sentAt: Date;
}): Promise<void> {
  const reminder = values.payload.afterSend?.scheduleReminder;
  if (!reminder) return;
  const policy = await getReminderPolicy(reminder.stage);
  if (!policy) return;
  await sequelize.transaction(t =>
    scheduleJobs(
      [
        nextReminderJob({
          studentId: values.student.id,
          stage: reminder.stage,
          reminderNumber: reminder.reminderNumber,
          from: values.sentAt,
          intervalHours: policy.interval_hours,
        }),
      ],
      t
    )
  );
}
