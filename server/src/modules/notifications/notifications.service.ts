import type { NotificationItem } from '@alcovia/shared/api-types.ts';

import { listNotifications, type NotificationListFilter } from './notifications.repository.ts';

const iso = (value: Date | string | null) => (value === null ? null : new Date(value).toISOString());

/** Message history: one student's (student page) or everyone's (outbox). */
export async function getNotifications(
  filter: Omit<NotificationListFilter, 'limit'> & { limit?: number }
): Promise<NotificationItem[]> {
  const rows = await listNotifications({ ...filter, limit: filter.limit ?? 100 });
  return rows.map(row => ({
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    recipientType: row.recipient_type,
    recipientAddress: row.recipient_address,
    channel: row.channel,
    providerName: row.provider_name,
    templateKey: row.template_key,
    deliveryStatus: row.delivery_status,
    attemptNumber: row.attempt_number,
    fallbackForNotificationId: row.fallback_for_notification_id,
    failureReason: row.failure_reason,
    preview: row.preview ?? '',
    sentAt: iso(row.sent_at),
    createdAt: iso(row.created_at)!,
  }));
}
