import { addMilliseconds } from 'date-fns';

import { STAGES, type Stage } from '@alcovia/shared/stages.ts';
import {
  ESCALATION_REASONS,
  JOB_TYPES,
  RECIPIENT_TYPES,
  TEMPLATE_KEYS,
  type EscalationReason,
  type RecipientType,
  type TemplateKey,
} from '@alcovia/shared/statuses.ts';

import type { JobSpec } from './job-spec.ts';

/**
 * Which message, to whom, for each stage reminder — pure, so the whole plan
 * can be unit-tested and read in one place (Eraser section 04).
 */

/** The person whose response we are waiting for. The reminder interval counts from the last message to them (A56). */
export const MAIN_RECIPIENT: Partial<Record<Stage, RecipientType>> = {
  [STAGES.PARENT_FORM_PENDING]: RECIPIENT_TYPES.PARENT,
  [STAGES.APP_INSTALL_PENDING]: RECIPIENT_TYPES.PARENT,
  [STAGES.IN_APP_ONBOARDING]: RECIPIENT_TYPES.STUDENT,
};

/** Reason recorded when the reminders run out (A73). */
export const ESCALATION_REASON_FOR_STAGE: Partial<Record<Stage, EscalationReason>> = {
  [STAGES.PARENT_FORM_PENDING]: ESCALATION_REASONS.PARENT_FORM_NOT_SUBMITTED,
  [STAGES.APP_INSTALL_PENDING]: ESCALATION_REASONS.APP_NOT_INSTALLED,
  [STAGES.IN_APP_ONBOARDING]: ESCALATION_REASONS.ONBOARDING_INCOMPLETE,
};

/** The reminder message for a stage and recipient; null = this person gets nothing in this stage. */
export function reminderTemplateFor(stage: Stage, recipientType: RecipientType): TemplateKey | null {
  if (recipientType === RECIPIENT_TYPES.CRO) return TEMPLATE_KEYS.CRO_STAGE_REMINDER;
  if (stage === STAGES.PARENT_FORM_PENDING) {
    return recipientType === RECIPIENT_TYPES.PARENT ? TEMPLATE_KEYS.PARENT_FORM_REMINDER : null;
  }
  if (stage === STAGES.APP_INSTALL_PENDING) {
    return recipientType === RECIPIENT_TYPES.STUDENT
      ? TEMPLATE_KEYS.APP_INSTALL_REMINDER_STUDENT
      : TEMPLATE_KEYS.APP_INSTALL_REMINDER;
  }
  if (stage === STAGES.IN_APP_ONBOARDING) {
    return recipientType === RECIPIENT_TYPES.STUDENT ? TEMPLATE_KEYS.ONBOARDING_NUDGE : null;
  }
  return null;
}

export function stageReminderKey(studentId: number, stage: Stage, reminderNumber: number): string {
  return `${JOB_TYPES.STAGE_REMINDER}:student:${studentId}:${stage}:${reminderNumber}`;
}

/** The STAGE_REMINDER job for reminder N, one interval after `from`. */
export function nextReminderJob(values: {
  studentId: number;
  stage: Stage;
  reminderNumber: number;
  from: Date;
  intervalHours: number;
}): JobSpec {
  const { studentId, stage, reminderNumber, from, intervalHours } = values;
  return {
    jobType: JOB_TYPES.STAGE_REMINDER,
    dedupeKey: stageReminderKey(studentId, stage, reminderNumber),
    runAt: addMilliseconds(from, intervalHours * 3_600_000),
    studentId,
    expectedStudentStage: stage,
    payload: { stage, reminderNumber },
  };
}
