import { CHANNELS, JOB_TYPES, RECIPIENT_TYPES, TEMPLATE_KEYS } from '@alcovia/shared/statuses.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import sequelize from '#database/index.ts';
import type { JobHandler } from '#modules/scheduler/job-handler.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import { getChannelOrder } from '../channel-policy.ts';
import type { SendNotificationPayload } from '../send-payload.ts';

/**
 * SEND_PARENT_FORM_LINK — the first message of onboarding (Stage 2).
 *
 * The brief asks for the link on SMS/WhatsApp AND email (A62), so this fans out
 * into two independent send jobs: the phone channels in the configured order
 * (WhatsApp, falling back to SMS) and email. Each one applies quiet hours,
 * retries and fallback on its own. Reminder 1 is scheduled by whichever is
 * accepted first (A56); the job key makes sure it happens once.
 */
export const sendParentFormLinkHandler: JobHandler = async ({ job, student, now }) => {
  if (!student) return { status: 'skipped', reason: 'No student' };
  const order = await getChannelOrder(RECIPIENT_TYPES.PARENT, TEMPLATE_KEYS.PARENT_FORM_LINK);
  const phoneChannels = order.filter(channel => channel !== CHANNELS.EMAIL);
  const emailChannels = order.filter(channel => channel === CHANNELS.EMAIL);

  const base: SendNotificationPayload = {
    templateKey: TEMPLATE_KEYS.PARENT_FORM_LINK,
    recipientType: RECIPIENT_TYPES.PARENT,
    afterSend: { scheduleReminder: { stage: STAGES.PARENT_FORM_PENDING, reminderNumber: 1 } },
  };
  const sends = [
    { part: 'phone', channels: phoneChannels },
    { part: 'email', channels: emailChannels },
  ].filter(send => send.channels.length > 0);

  await sequelize.transaction(t =>
    scheduleJobs(
      sends.map(send => ({
        jobType: JOB_TYPES.SEND_NOTIFICATION,
        dedupeKey: `${job.dedupe_key}|${send.part}`,
        runAt: now,
        studentId: student.id,
        expectedStudentStage: STAGES.PARENT_FORM_PENDING,
        payload: {
          ...base,
          channels: send.channels,
          rootKey: `${job.dedupe_key}|${send.part}`,
          groupKey: job.dedupe_key,
        },
      })),
      t
    )
  );
  return { status: 'done', note: `Form link queued on ${sends.map(send => send.channels.join('→')).join(' and ')}` };
};
