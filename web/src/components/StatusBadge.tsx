import { statusLabel, type StatusKind } from '@alcovia/shared/plain-words.ts';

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

/** `kind` picks the words: a PENDING job is "Scheduled", a PENDING message is "Waiting". */
export function StatusBadge({ status, kind = 'other' }: { status: string; kind?: StatusKind }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{statusLabel(status, kind)}</Badge>;
}
