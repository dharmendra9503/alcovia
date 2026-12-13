import { STAGES, type Stage } from '@alcovia/shared/stages.ts';
import { JOB_TYPES, RECIPIENT_TYPES, TEMPLATE_KEYS } from '@alcovia/shared/statuses.ts';

import type { JobSpec } from '#modules/scheduler/job-spec.ts';
import { nextReminderJob } from '#modules/scheduler/reminder-plan.ts';

/**
 * What must happen when a student ENTERS a stage — one place for all stages.
 * Pure: no database, no clock, so it is easy to read and to unit test.
 *
 * Reminders are not scheduled here. Reminder 1 is counted from the moment the
 * first message actually reaches the main recipient (A56) — a payment at 11 PM
 * sends the link at 8 AM, so reminder 1 belongs at 12 PM, not 3 AM. The sender
 * (Phase 3) schedules it after that first send.
 */
export interface StageEntryContext {
  studentId: number;
  now: Date;
  /** Earliest time a CRO may be messaged (quiet hours applied by the caller). */
  croAllowedAt: Date;
  /** The stage's reminder interval (getReminderPolicy), or null when it has no reminders. */
  reminderIntervalHours: number | null;
}

export function buildStageEntryJobs(stage: Stage, context: StageEntryContext): JobSpec[] {
  const { studentId, now, croAllowedAt, reminderIntervalHours } = context;

  switch (stage) {
    case STAGES.PARENT_FORM_PENDING:
      return [
        {
          // Fans out to the parent's phone (WhatsApp → SMS) and email (A62), each in quiet hours.
          jobType: JOB_TYPES.SEND_PARENT_FORM_LINK,
          dedupeKey: `${JOB_TYPES.SEND_PARENT_FORM_LINK}:student:${studentId}`,
          runAt: now,
          studentId,
          expectedStudentStage: STAGES.PARENT_FORM_PENDING,
        },
        {
          // The CRO hears about every new student, even if the parent is very quick (so no expected stage).
          jobType: JOB_TYPES.SEND_NOTIFICATION,
          dedupeKey: `${JOB_TYPES.SEND_NOTIFICATION}:${TEMPLATE_KEYS.CRO_NEW_STUDENT}:student:${studentId}`,
          runAt: croAllowedAt,
          studentId,
          expectedStudentStage: null,
          payload: { templateKey: TEMPLATE_KEYS.CRO_NEW_STUDENT, recipientType: RECIPIENT_TYPES.CRO },
        },
      ];

    case STAGES.APP_INSTALL_PENDING:
      return [
        {
          jobType: JOB_TYPES.SEND_APP_LINK,
          dedupeKey: `${JOB_TYPES.SEND_APP_LINK}:student:${studentId}`,
          runAt: now,
          studentId,
          expectedStudentStage: STAGES.APP_INSTALL_PENDING,
        },
      ];

    // In-app onboarding: no message on entry (the student is in the app right now),
    // so the reminder chain starts from the moment they arrive (A73).
    case STAGES.IN_APP_ONBOARDING:
      return reminderIntervalHours === null
        ? []
        : [nextReminderJob({ studentId, stage, reminderNumber: 1, from: now, intervalHours: reminderIntervalHours })];

    // Active: engagement checks run daily for everyone (Phase 7). Closed: nothing.
    case STAGES.ACTIVE:
    case STAGES.CLOSED:
      return [];
  }
}
