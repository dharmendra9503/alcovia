import { QueryTypes, type Transaction } from 'sequelize';

import {
  CHANNELS,
  DELIVERY_STATUSES,
  EMAIL_STATUSES,
  JOB_STATUSES,
  PHONE_STATUSES,
  type Channel,
  type DeliveryStatus,
  type ProviderName,
  type RecipientType,
} from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import { likeContains, sqlUtc } from '#database/sql.ts';
import {
  Notification,
  NotificationEmailDetail,
  NotificationSmsDetail,
  NotificationStatusEvent,
  NotificationWhatsappDetail,
  Parent,
} from '#models/index.ts';
import type { RenderedMessage } from '#modules/templates/templates.service.ts';

/** Database access for notifications. Business rules live in the sender and delivery-status service. */

/**
 * Save before send (golden rule 7): the notification row AND its channel
 * detail row, in the caller's transaction, BEFORE the provider is called.
 */
export async function insertNotificationWithDetail(
  values: {
    studentId: number;
    scheduledJobId: number;
    fallbackForNotificationId: number | null;
    recipientType: RecipientType;
    recipientAddress: string;
    channel: Channel;
    providerName: ProviderName;
    idempotencyKey: string;
    attemptNumber: number;
    message: RenderedMessage;
  },
  transaction: Transaction
) {
  const notification = await Notification.create(
    {
      student_id: values.studentId,
      scheduled_job_id: values.scheduledJobId,
      notification_template_id: values.message.templateId,
      fallback_for_notification_id: values.fallbackForNotificationId,
      recipient_type: values.recipientType,
      recipient_address: values.recipientAddress,
      channel: values.channel,
      provider_name: values.providerName,
      idempotency_key: values.idempotencyKey,
      delivery_status: DELIVERY_STATUSES.SENDING,
      attempt_number: values.attemptNumber,
    },
    { transaction }
  );
  const message = values.message;
  const notification_id = notification.id;
  if (message.channel === CHANNELS.SMS) {
    await NotificationSmsDetail.create(
      {
        notification_id,
        sender_id: message.senderId,
        dlt_template_id: message.dltTemplateId,
        message_text: message.text,
        sms_part_count: message.partCount,
      },
      { transaction }
    );
  } else if (message.channel === CHANNELS.WHATSAPP) {
    await NotificationWhatsappDetail.create(
      {
        notification_id,
        whatsapp_template_name: message.templateName,
        template_language: message.language,
        template_variables: message.slotValues,
        rendered_text: message.text,
      },
      { transaction }
    );
  } else {
    await NotificationEmailDetail.create(
      {
        notification_id,
        from_address: message.fromAddress,
        subject: message.subject,
        html_body: message.html,
        text_body: message.text,
      },
      { transaction }
    );
  }
  return notification;
}

/** Did any part of a split message reach the person? (keys of all parts start with groupKey + '|') */
export async function wasGroupDelivered(groupKey: string): Promise<boolean> {
  const rows = await sequelize.query<{ found: number }>(
    `SELECT 1 AS found
       FROM notifications
      WHERE idempotency_key LIKE :prefix
        AND delivery_status IN (:reached)
      LIMIT 1`,
    {
      replacements: {
        prefix: `${groupKey.replace(/[\\%_]/g, char => `\\${char}`)}|%`,
        reached: [DELIVERY_STATUSES.ACCEPTED, DELIVERY_STATUSES.DELIVERED, DELIVERY_STATUSES.READ],
      },
      type: QueryTypes.SELECT,
    }
  );
  return rows.length > 0;
}

/** Is another part of a split message still waiting or running? Then that part decides about escalating. */
export async function hasOtherActiveGroupJobs(groupKey: string, excludeJobId: number): Promise<boolean> {
  const rows = await sequelize.query<{ found: number }>(
    `SELECT 1 AS found
       FROM scheduled_jobs
      WHERE dedupe_key LIKE :prefix
        AND status IN (:active)
        AND id <> :excludeJobId
      LIMIT 1`,
    {
      replacements: {
        prefix: `${groupKey.replace(/[\\%_]/g, char => `\\${char}`)}|%`,
        active: [JOB_STATUSES.PENDING, JOB_STATUSES.RUNNING],
        excludeJobId,
      },
      type: QueryTypes.SELECT,
    }
  );
  return rows.length > 0;
}

export function findNotificationByIdempotencyKey(idempotencyKey: string) {
  return Notification.findOne({ where: { idempotency_key: idempotencyKey } });
}

export async function markNotificationAccepted(id: number, providerMessageId: string, sentAt: Date) {
  await Notification.update(
    { delivery_status: DELIVERY_STATUSES.ACCEPTED, provider_message_id: providerMessageId, sent_at: sentAt },
    { where: { id } }
  );
}

export async function markNotificationFailed(id: number, reason: string, transaction?: Transaction) {
  await Notification.update(
    { delivery_status: DELIVERY_STATUSES.FAILED, failure_reason: reason },
    { where: { id }, transaction }
  );
}

export async function markNotificationUnconfirmed(id: number, reason: string) {
  await Notification.update(
    { delivery_status: DELIVERY_STATUSES.UNCONFIRMED, failure_reason: reason },
    { where: { id, delivery_status: [DELIVERY_STATUSES.SENDING, DELIVERY_STATUSES.PENDING] } }
  );
}

/** A65: a number or address that failed for good is not tried again. Only parents have tracked contacts. */
export async function blockParentContact(parentId: number, channel: Channel, transaction: Transaction) {
  if (channel === CHANNELS.EMAIL) {
    await Parent.update({ email_status: EMAIL_STATUSES.BOUNCED }, { where: { id: parentId }, transaction });
  } else if (channel === CHANNELS.SMS) {
    // An SMS "invalid number" means the number itself is wrong. A WhatsApp failure
    // ("not on WhatsApp") does not: SMS to the same number may still work.
    await Parent.update({ phone_status: PHONE_STATUSES.INVALID }, { where: { id: parentId }, transaction });
  }
}

/**
 * Sends that started but never finished: still SENDING after `minutes` of REAL
 * time (a worker crashed between "saved" and "provider answered").
 */
export function findStuckSends(minutes: number) {
  return sequelize.query<{ id: number; provider_name: ProviderName; idempotency_key: string }>(
    `SELECT id, provider_name, idempotency_key
       FROM notifications
      WHERE delivery_status = :sending
        AND updated_at < UTC_TIMESTAMP() - INTERVAL :minutes MINUTE
      ORDER BY id
      LIMIT 200`,
    { replacements: { sending: DELIVERY_STATUSES.SENDING, minutes }, type: QueryTypes.SELECT }
  );
}

export function lockNotificationByProviderMessageId(providerMessageId: string, transaction: Transaction) {
  return Notification.findOne({
    where: { provider_message_id: providerMessageId },
    lock: transaction.LOCK.UPDATE,
    transaction,
  });
}

export async function insertStatusEvent(
  values: { notificationId: number; providerEventId: string; status: DeliveryStatus; raw: Record<string, unknown> },
  transaction: Transaction
) {
  await NotificationStatusEvent.create(
    {
      notification_id: values.notificationId,
      provider_event_id: values.providerEventId,
      delivery_status: values.status,
      raw_payload: values.raw,
    },
    { transaction }
  );
}

export async function setDeliveryStatus(
  id: number,
  status: DeliveryStatus,
  failureReason: string | null,
  transaction: Transaction
) {
  await Notification.update(
    { delivery_status: status, ...(failureReason ? { failure_reason: failureReason } : {}) },
    { where: { id }, transaction }
  );
}

// ── Admin views ──────────────────────────────────────────────────────────────

export interface NotificationListRow {
  id: number;
  student_id: number;
  student_name: string;
  recipient_type: string;
  recipient_address: string;
  channel: string;
  provider_name: string;
  template_key: string;
  delivery_status: string;
  attempt_number: number;
  fallback_for_notification_id: number | null;
  failure_reason: string | null;
  preview: string | null;
  sent_at: Date | null;
  created_at: Date;
}

export interface NotificationListFilter {
  studentId?: number;
  q?: string;
  croId?: number;
  channel?: string;
  /** an exact delivery status, or the group 'problems' (FAILED, BOUNCED, UNCONFIRMED) */
  status?: string;
  recipientType?: string;
  templateKey?: string;
  /** only messages created at or after this moment (UTC) */
  since?: Date;
  limit: number;
}

/**
 * Newest first; one student (student page) or everyone (the outbox), narrowed
 * by filters. Fixed condition strings only; values are replacements (rule 8).
 */
export function listNotifications(filter: NotificationListFilter) {
  const conditions: string[] = [];
  const replacements: Record<string, unknown> = { limit: filter.limit };
  const add = (condition: string, values: Record<string, unknown>) => {
    conditions.push(condition);
    Object.assign(replacements, values);
  };

  if (filter.studentId) add('n.student_id = :studentId', { studentId: filter.studentId });
  if (filter.q) add('(student.name LIKE :q OR n.recipient_address LIKE :q)', { q: likeContains(filter.q) });
  if (filter.croId) add('student.assigned_cro_id = :croId', { croId: filter.croId });
  if (filter.channel) add('n.channel = :channel', { channel: filter.channel });
  if (filter.status === 'problems') {
    add('n.delivery_status IN (:problemStatuses)', {
      problemStatuses: [DELIVERY_STATUSES.FAILED, DELIVERY_STATUSES.BOUNCED, DELIVERY_STATUSES.UNCONFIRMED],
    });
  } else if (filter.status) add('n.delivery_status = :status', { status: filter.status });
  if (filter.recipientType) add('n.recipient_type = :recipientType', { recipientType: filter.recipientType });
  if (filter.templateKey) add('template.template_key = :templateKey', { templateKey: filter.templateKey });
  if (filter.since) add('n.created_at >= :since', { since: sqlUtc(filter.since) });

  return sequelize.query<NotificationListRow>(
    `SELECT n.id, n.student_id, student.name AS student_name, n.recipient_type, n.recipient_address,
            n.channel, n.provider_name, template.template_key, n.delivery_status, n.attempt_number,
            n.fallback_for_notification_id, n.failure_reason, n.sent_at, n.created_at,
            COALESCE(whatsapp.rendered_text, sms.message_text, email.subject) AS preview
       FROM notifications AS n
       JOIN students AS student ON student.id = n.student_id
       JOIN notification_templates AS template ON template.id = n.notification_template_id
       LEFT JOIN notification_whatsapp_details AS whatsapp ON whatsapp.notification_id = n.id
       LEFT JOIN notification_sms_details AS sms ON sms.notification_id = n.id
       LEFT JOIN notification_email_details AS email ON email.notification_id = n.id
      ${conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY n.id DESC
      LIMIT :limit`,
    { replacements, type: QueryTypes.SELECT }
  );
}

export function findNotificationById(id: number) {
  return Notification.findByPk(id);
}
