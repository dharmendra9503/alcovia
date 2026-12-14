import { channelPlan } from '@alcovia/shared/plain-words.ts';
import type { Stage } from '@alcovia/shared/stages.ts';
import {
  CHANNELS,
  JOB_TYPES,
  RECIPIENT_TYPES,
  type RecipientType,
  type TemplateKey,
} from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import type { ScheduledJobModel } from '#models/ScheduledJob.ts';
import type { StudentModel } from '#models/Student.ts';
import type { JobResult } from '#modules/scheduler/job-handler.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import { getChannelOrder } from './channel-policy.ts';
import type { SendNotificationPayload } from './send-payload.ts';

/**
 * The first message of a stage (form link, app link) goes to the person on
 * their phone AND by email (A62), as independent parts that share one
 * groupKey: each part retries and falls back on its own, the CRO is alerted
 * only if NO part reaches anyone (A62), and reminder 1 is scheduled from the
 * first part accepted for the stage's main recipient (A56).
 */
export async function fanOutFirstMessage(values: {
  job: ScheduledJobModel;
  student: StudentModel;
  now: Date;
  stage: Stage;
  /** Who gets which message; the first one is the stage's main recipient (starts the reminders). */
  recipients: Array<{ recipientType: RecipientType; templateKey: TemplateKey }>;
}): Promise<JobResult> {
  const { job, student, now, stage, recipients } = values;
  const groupKey = job.dedupe_key;
  const parts: Array<{
    name: string;
    recipientType: RecipientType;
    templateKey: TemplateKey;
    channels: (typeof CHANNELS)[keyof typeof CHANNELS][];
  }> = [];

  for (const { recipientType, templateKey } of recipients) {
    const order = await getChannelOrder(recipientType, templateKey);
    const who = recipientType.toLowerCase();
    const phone = order.filter(channel => channel !== CHANNELS.EMAIL);
    const email = order.filter(channel => channel === CHANNELS.EMAIL);
    if (phone.length > 0) parts.push({ name: `${who}-phone`, recipientType, templateKey, channels: phone });
    // Students have no email (A17).
    if (email.length > 0 && recipientType !== RECIPIENT_TYPES.STUDENT) {
      parts.push({ name: `${who}-email`, recipientType, templateKey, channels: email });
    }
  }

  await sequelize.transaction(t =>
    scheduleJobs(
      parts.map(part => {
        const payload: SendNotificationPayload = {
          templateKey: part.templateKey,
          recipientType: part.recipientType,
          channels: part.channels,
          rootKey: `${groupKey}|${part.name}`,
          groupKey,
          ...(part.recipientType === recipients[0].recipientType
            ? { afterSend: { scheduleReminder: { stage, reminderNumber: 1 } } }
            : {}),
        };
        return {
          jobType: JOB_TYPES.SEND_NOTIFICATION,
          dedupeKey: `${groupKey}|${part.name}`,
          runAt: now,
          studentId: student.id,
          expectedStudentStage: stage,
          payload: payload as unknown as Record<string, unknown>,
        };
      }),
      t
    )
  );
  return {
    status: 'done',
    note: `Created ${parts.length} message${parts.length === 1 ? '' : 's'}: ${listWords(parts.map(part => `one to ${partLabel(part.name, part.channels)}`))}.`,
  };
}

/** "parent-phone" → "the parent’s phone (WhatsApp, or SMS if that fails)"; "parent-email" → "the parent’s email". */
function partLabel(name: string, channels: readonly string[]): string {
  const [who, kind] = name.split('-');
  return kind === 'email' ? `the ${who}’s email` : `the ${who}’s phone (${channelPlan(channels)})`;
}

/** ["a","b","c"] → "a, b and c". */
function listWords(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
