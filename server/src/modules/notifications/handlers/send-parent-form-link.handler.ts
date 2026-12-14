import { STAGES } from '@alcovia/shared/stages.ts';
import { RECIPIENT_TYPES, TEMPLATE_KEYS } from '@alcovia/shared/statuses.ts';

import type { JobHandler } from '#modules/scheduler/job-handler.ts';

import { fanOutFirstMessage } from '../first-message.ts';

/** SEND_PARENT_FORM_LINK — Stage 2's first message: the form link to the parent (phone + email). */
export const sendParentFormLinkHandler: JobHandler = async ({ job, student, now }) => {
  if (!student) return { status: 'skipped', reason: 'Skipped: student not found.' };
  return fanOutFirstMessage({
    job,
    student,
    now,
    stage: STAGES.PARENT_FORM_PENDING,
    recipients: [{ recipientType: RECIPIENT_TYPES.PARENT, templateKey: TEMPLATE_KEYS.PARENT_FORM_LINK }],
  });
};
