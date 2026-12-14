import { STAGES } from '@alcovia/shared/stages.ts';
import { RECIPIENT_TYPES, TEMPLATE_KEYS } from '@alcovia/shared/statuses.ts';

import type { JobHandler } from '#modules/scheduler/job-handler.ts';

import { fanOutFirstMessage } from '../first-message.ts';

/**
 * SEND_APP_LINK — Stage 3's first message, sent when the parent form is
 * submitted: the app link to the parent (phone + email) and to the student's
 * phone from the form. The parent is the main recipient: reminders count from
 * the parent's message (A56).
 */
export const sendAppLinkHandler: JobHandler = async ({ job, student, now }) => {
  if (!student) return { status: 'skipped', reason: 'Skipped: student not found.' };
  return fanOutFirstMessage({
    job,
    student,
    now,
    stage: STAGES.APP_INSTALL_PENDING,
    recipients: [
      { recipientType: RECIPIENT_TYPES.PARENT, templateKey: TEMPLATE_KEYS.APP_LINK },
      { recipientType: RECIPIENT_TYPES.STUDENT, templateKey: TEMPLATE_KEYS.APP_LINK_STUDENT },
    ],
  });
};
