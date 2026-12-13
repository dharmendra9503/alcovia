import { addMinutes } from 'date-fns';
import { UniqueConstraintError } from 'sequelize';

import { DELIVERY_STATUSES, ESCALATION_REASONS, RECIPIENT_TYPES } from '@alcovia/shared/statuses.ts';
import { CHANNEL_LABELS, channelList, RECIPIENT_LABELS, statusLabel } from '@alcovia/shared/plain-words.ts';

import { formatInTimeZone } from 'date-fns-tz';

import { clock } from '#core/clock.ts';
import { getQuietHoursFor, nextAllowedTime } from '#core/quiet-hours.ts';
import sequelize from '#database/index.ts';
import { openEscalation } from '#modules/escalations/escalations.service.ts';
import type { JobHandler, JobResult } from '#modules/scheduler/job-handler.ts';
import { buildTemplateVariables } from '#modules/templates/template-variables.ts';
import { findChannelsWithTemplate } from '#modules/templates/templates.repository.ts';
import { renderMessage } from '#modules/templates/templates.service.ts';

import { getChannelOrder } from '../channel-policy.ts';
import { applyDeliveryStatus } from '../delivery-status.service.ts';
import {
  blockParentContact,
  findNotificationByIdempotencyKey,
  insertNotificationWithDetail,
  markNotificationAccepted,
  markNotificationFailed,
  markNotificationUnconfirmed,
  hasOtherActiveGroupJobs,
  wasGroupDelivered,
} from '../notifications.repository.ts';
import { getProvider } from '../providers/index.ts';
import { addressFor, resolveRecipient } from '../recipients.ts';
import { morningSpreadMinutes, pickChannel } from '../send-decisions.ts';
import { runAfterSend } from '../send-after.ts';
import { scheduleNextTryAfterFailure } from '../send-follow-ups.ts';
import type { SendNotificationPayload } from '../send-payload.ts';

/**
 * SEND_NOTIFICATION / RETRY_NOTIFICATION — one message to one person (Eraser 05).
 *
 *  1. quiet hours, checked now (A34): outside 08:00–20:00 IST → come back at the
 *     next allowed time + a 0–30 min spread (A57);
 *  2. pick the channel: order from getChannelOrder(), skipping channels this
 *     person can't get; none left → CRO escalation (ALL_CHANNELS_FAILED);
 *  3. SAVE BEFORE SEND: notification + detail row committed with status SENDING
 *     and a unique idempotency_key — a re-run finds it and never sends twice;
 *  4. call the provider; 5. ACCEPTED → done; FAILED → retry or fallback job.
 */
export const sendNotificationHandler: JobHandler = async ({ job, student, now }) => {
  if (!student) return { status: 'skipped', reason: 'A message job needs a student' };
  const payload = job.job_payload as unknown as SendNotificationPayload;
  const rootKey = payload.rootKey ?? job.dedupe_key;
  const attempt = payload.attempt ?? 1;

  const recipient = await resolveRecipient(student, payload.recipientType);
  if (!recipient)
    return { status: 'skipped', reason: `Skipped: no one to send to (${RECIPIENT_LABELS[payload.recipientType]})` };

  // 1. Quiet hours
  const window = await getQuietHoursFor({ recipientType: recipient.type, parentId: recipient.parentId });
  const allowedAt = nextAllowedTime(now, window);
  if (allowedAt.getTime() > now.getTime()) {
    const runAt = addMinutes(allowedAt, morningSpreadMinutes(job.id));
    return {
      status: 'rescheduled',
      runAt,
      reason: `Night-time (quiet hours): waits until ${formatInTimeZone(runAt, window.timezone, 'd MMM, h:mm a')}${window.timezone === 'Asia/Kolkata' ? ' IST' : ` (${window.timezone})`}`,
    };
  }

  // 2. Channel
  const order = payload.channels ?? (await getChannelOrder(payload.recipientType, payload.templateKey));
  const channelsWithTemplate = await findChannelsWithTemplate(payload.templateKey);
  const pick = pickChannel(
    order,
    payload.channelIndex ?? 0,
    channel => channelsWithTemplate.includes(channel) && addressFor(recipient, channel) !== null
  );
  if (!pick) return noChannelLeft(payload, recipient.hasBlockedContact, student.id, order, job.id);
  const { channel, index: channelIndex } = pick;
  const provider = getProvider(channel);
  const idempotencyKey = `${rootKey}|${channel}|try${attempt}`;

  // 3. Save before send
  let saved;
  try {
    saved = await sequelize.transaction(async t => {
      const message = await renderMessage(payload.templateKey, channel, needed =>
        buildTemplateVariables({
          student,
          recipientName: recipient.name,
          needed,
          extra: payload.variables,
          transaction: t,
        })
      );
      const notification = await insertNotificationWithDetail(
        {
          studentId: student.id,
          scheduledJobId: job.id,
          fallbackForNotificationId: payload.fallbackForNotificationId ?? null,
          recipientType: recipient.type,
          recipientAddress: addressFor(recipient, channel)!,
          channel,
          providerName: provider.name,
          idempotencyKey,
          attemptNumber: attempt,
          message,
        },
        t
      );
      return { notification, message };
    });
  } catch (error) {
    if (!(error instanceof UniqueConstraintError)) throw error;
    return handleAlreadySaved(idempotencyKey);
  }
  const { notification, message } = saved;

  // 4. Send. A crash or timeout here leaves the row SENDING; recovery marks it
  //    UNCONFIRMED and it is never resent blindly (A66).
  let result;
  try {
    result = await provider.send({
      to: notification.recipient_address,
      message,
      reference: idempotencyKey,
    });
  } catch (error) {
    await markNotificationUnconfirmed(notification.id, `Provider call failed: ${String(error)}`);
    return {
      status: 'done',
      note: `${CHANNEL_LABELS[channel]}: not sure it went out, so it was not sent again (marked “not confirmed”)`,
    };
  }

  // 5. Outcome
  if (result.outcome === 'ACCEPTED') {
    const sentAt = clock.now();
    await markNotificationAccepted(notification.id, result.providerMessageId, sentAt);
    await runAfterSend({ payload, student, sentAt });
    if (provider.isMock) {
      // A real provider would call our status webhook a moment later.
      await applyDeliveryStatus({
        providerMessageId: result.providerMessageId,
        providerEventId: `${result.providerMessageId}:delivered`,
        status: DELIVERY_STATUSES.DELIVERED,
        raw: { mock: true },
      });
    }
    return { status: 'done', note: `Sent by ${CHANNEL_LABELS[channel]}` };
  }

  const followUp = await sequelize.transaction(async t => {
    await markNotificationFailed(notification.id, result.reason, t);
    if (result.isPermanent && recipient.parentId) await blockParentContact(recipient.parentId, channel, t);
    return scheduleNextTryAfterFailure(
      {
        job,
        payload,
        failedNotificationId: notification.id,
        channel,
        channelIndex,
        isPermanent: result.isPermanent,
        now: clock.now(),
      },
      t
    );
  });
  return { status: 'done', note: `${CHANNEL_LABELS[channel]} failed (${result.reason}). ${followUp}` };
};

/** The job ran before (worker crashed after saving): decide from what was saved, never send blindly. */
async function handleAlreadySaved(idempotencyKey: string): Promise<JobResult> {
  const existing = await findNotificationByIdempotencyKey(idempotencyKey);
  if (!existing) return { status: 'done', note: 'Already handled earlier' };
  if (
    existing.delivery_status === DELIVERY_STATUSES.SENDING ||
    existing.delivery_status === DELIVERY_STATUSES.PENDING
  ) {
    await markNotificationUnconfirmed(existing.id, 'Worker stopped mid-send; outcome unknown');
    return {
      status: 'done',
      note: `Not sure message #${existing.id} went out, so it was not sent again (marked “not confirmed”)`,
    };
  }
  return {
    status: 'done',
    note: `Message #${existing.id} was already handled (${statusLabel(existing.delivery_status, 'message').toLowerCase()})`,
  };
}

/** No channel left to try for this person. */
async function noChannelLeft(
  payload: SendNotificationPayload,
  hasBlockedContact: boolean,
  studentId: number,
  order: string[],
  jobId: number
): Promise<JobResult> {
  const cameFromFailure = Boolean(payload.fallbackForNotificationId);
  if (payload.groupKey) {
    // A split message (form link: phone + email) escalates only when its LAST part fails.
    if (await wasGroupDelivered(payload.groupKey)) {
      return {
        status: 'done',
        note: `Every channel failed (${channelList(order)}), but the message reached them another way`,
      };
    }
    if (await hasOtherActiveGroupJobs(payload.groupKey, jobId)) {
      return {
        status: 'done',
        note: `Every channel failed (${channelList(order)}); the other part of this message is still trying`,
      };
    }
  }
  // A CRO alert that can't be delivered must not create another CRO alert.
  if (payload.recipientType !== RECIPIENT_TYPES.CRO && (cameFromFailure || hasBlockedContact)) {
    const { created } = await openEscalation({
      studentId,
      reason: ESCALATION_REASONS.ALL_CHANNELS_FAILED,
      context: {
        templateKey: payload.templateKey,
        recipientType: payload.recipientType,
        channelsTried: order,
        lastNotificationId: payload.fallbackForNotificationId ?? null,
      },
    });
    return {
      status: 'done',
      note: created
        ? 'Every channel failed: the CRO was alerted'
        : 'Every channel failed: the CRO already has an open alert',
    };
  }
  return {
    status: 'skipped',
    reason: `Skipped: ${RECIPIENT_LABELS[payload.recipientType]} has no contact we can use (${channelList(order)})`,
  };
}
