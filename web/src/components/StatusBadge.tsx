import { Badge, type BadgeTone } from './ui/index.ts';

/** Job and enrollment statuses share one colour scheme. */
const TONES: Record<string, BadgeTone> = {
  PENDING: 'gold',
  RUNNING: 'forest',
  DONE: 'success',
  CANCELLED: 'neutral',
  FAILED: 'danger',
  RECEIVED: 'forest',
  PROCESSED: 'success',
  IGNORED: 'neutral',
  CREATED: 'success',
  DUPLICATE_EVENT: 'neutral',
  ALREADY_ENROLLED: 'neutral',
  // message delivery
  SENDING: 'forest',
  ACCEPTED: 'forest',
  DELIVERED: 'success',
  READ: 'success',
  BOUNCED: 'danger',
  UNCONFIRMED: 'gold',
  // escalations
  OPEN: 'maroon',
  RESOLVED: 'neutral',
  // question sets
  DRAFT: 'gold',
  PUBLISHED: 'success',
  ARCHIVED: 'neutral',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{status.replaceAll('_', ' ').toLowerCase()}</Badge>;
}
