import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { NotificationItem } from '@alcovia/shared/api-types.ts';

import { api } from '../api/client.ts';
import { formatIst } from '../lib/format.ts';
import {
  CHANNEL_LABELS,
  MESSAGE_TYPE_LABELS,
  PROVIDER_LABELS,
  RECIPIENT_SHORT_LABELS,
} from '@alcovia/shared/plain-words.ts';
import { StatusBadge } from './StatusBadge.tsx';
import { Badge, EmptyState } from './ui/index.ts';

/**
 * Message history: every try on every channel, newest first. Retries show their
 * attempt number; a fallback points to the message it replaced.
 * In test mode, accepted messages can be given a provider status (read, bounced…).
 */
export function NotificationList({
  notifications,
  showStudent = false,
  canSimulateStatus = false,
  onChanged,
}: {
  notifications: NotificationItem[];
  showStudent?: boolean;
  canSimulateStatus?: boolean;
  onChanged?: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);

  async function simulate(id: number, status: 'READ' | 'BOUNCED') {
    setBusyId(id);
    try {
      await api.post(`/dev/notifications/${id}/status`, { status });
      onChanged?.();
    } finally {
      setBusyId(null);
    }
  }

  if (notifications.length === 0)
    return <EmptyState title="No messages yet">They appear here as the worker sends them.</EmptyState>;

  return (
    <ol className="-mx-5 -my-4 divide-y divide-ink-100">
      {notifications.map(item => {
        const accepted = ['ACCEPTED', 'DELIVERED', 'READ'].includes(item.deliveryStatus);
        return (
          <li key={item.id} className="px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="forest">{CHANNEL_LABELS[item.channel] ?? item.channel}</Badge>
              <StatusBadge status={item.deliveryStatus} kind="message" />
              <span className="text-[12px] font-medium text-ink-900">
                {RECIPIENT_SHORT_LABELS[item.recipientType] ?? item.recipientType} · {item.recipientAddress}
              </span>
              {showStudent && (
                <Link to={`/admin/students/${item.studentId}`} className="text-[12px] text-forest-700 hover:underline">
                  {item.studentName}
                </Link>
              )}
              <span className="ml-auto text-[11px] whitespace-nowrap text-ink-400">
                {formatIst(item.sentAt ?? item.createdAt)}
              </span>
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-600">{item.preview}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
              <span>{MESSAGE_TYPE_LABELS[item.templateKey] ?? item.templateKey}</span>
              <span>via {PROVIDER_LABELS[item.providerName] ?? item.providerName}</span>
              {item.attemptNumber > 1 && <span className="text-gold-700">try {item.attemptNumber}</span>}
              {item.fallbackForNotificationId && (
                <span className="text-gold-700">sent because message #{item.fallbackForNotificationId} failed</span>
              )}
              <span>#{item.id}</span>
              {canSimulateStatus && accepted && item.deliveryStatus !== 'READ' && (
                <span className="ml-auto flex gap-1">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void simulate(item.id, 'READ')}
                    className="rounded px-1.5 py-0.5 text-forest-700 hover:bg-forest-50"
                  >
                    mark read
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void simulate(item.id, 'BOUNCED')}
                    className="rounded px-1.5 py-0.5 text-maroon-600 hover:bg-maroon-50"
                  >
                    bounce
                  </button>
                </span>
              )}
            </div>
            {item.failureReason && <p className="mt-1 text-[11px] text-maroon-600">{item.failureReason}</p>}
          </li>
        );
      })}
    </ol>
  );
}
