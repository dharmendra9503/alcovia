import { Badge, type BadgeTone } from './ui/index.ts';

/** Job and enrollment statuses share one colour scheme. */
const TONES: Record<string, BadgeTone> = {
  PENDING: 'warning',
  RUNNING: 'info',
  DONE: 'success',
  CANCELLED: 'neutral',
  FAILED: 'danger',
  RECEIVED: 'info',
  PROCESSED: 'success',
  IGNORED: 'neutral',
  CREATED: 'success',
  DUPLICATE_EVENT: 'neutral',
  ALREADY_ENROLLED: 'neutral',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{status.replaceAll('_', ' ').toLowerCase()}</Badge>;
}
