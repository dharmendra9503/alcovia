import type { AuditEntry } from '@alcovia/shared/api-types.ts';
import { describeSettingValue, MESSAGE_TYPE_LABELS, SETTING_LABELS } from '@alcovia/shared/plain-words.ts';
import { STAGE_LABELS, isStage } from '@alcovia/shared/stages.ts';

/** Plain words for audit action types. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  GRANT_TRIAL: 'granted a trial',
  PAUSE_AUTOMATION: 'paused automation',
  RESUME_AUTOMATION: 'resumed automation',
  MANUAL_RESEND: 'resent a message',
  MANUAL_STAGE_MOVE: 'moved the stage',
  CLOSE_STUDENT: 'closed the student',
  REASSIGN_CRO: 'reassigned the CRO',
  UPDATE_SETTING: 'changed a setting',
  UPDATE_TEMPLATE: 'changed a template',
  PUBLISH_QUESTION_SET: 'published questions',
  RESOLVE_ESCALATION: 'resolved an escalation',
  RETRY_JOB: 'retried a failed job',
  CONFIRM_MESSAGE: 'confirmed a message',
};

const stage = (value: unknown) => (isStage(value) ? STAGE_LABELS[value] : String(value));
const short = (value: unknown) => {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
};

/** One line explaining an audit entry's details. */
export function describeAuditEntry(entry: AuditEntry): string {
  const d = entry.details as Record<string, unknown>;
  switch (entry.actionType) {
    case 'MANUAL_STAGE_MOVE':
      return `${stage(d.from)} → ${stage(d.to)} — “${d.reason}”`;
    case 'CLOSE_STUDENT':
    case 'PAUSE_AUTOMATION':
    case 'RESUME_AUTOMATION':
      return d.reason ? `“${d.reason}”` : '';
    case 'RESOLVE_ESCALATION':
      return `“${d.note}”`;
    case 'UPDATE_SETTING':
      return `${SETTING_LABELS[String(d.key)] ?? String(d.key)}: ${describeSettingValue(String(d.key), d.oldValue)} → ${describeSettingValue(String(d.key), d.newValue)}`;
    case 'PUBLISH_QUESTION_SET':
      return `version ${d.version} (${d.questionCount} questions)`;
    case 'REASSIGN_CRO':
      return d.toCroName ? `${d.fromCroName ?? 'unassigned'} → ${d.toCroName}` : short(d);
    case 'CONFIRM_MESSAGE':
      return d.wasDelivered ? 'was delivered' : 'was NOT delivered';
    case 'MANUAL_RESEND':
      return MESSAGE_TYPE_LABELS[String(d.templateKey)] ?? 'a message';
    default:
      return short(d);
  }
}
