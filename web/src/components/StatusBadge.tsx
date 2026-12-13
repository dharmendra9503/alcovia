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
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{status.replaceAll('_', ' ').toLowerCase()}</Badge>;
}
