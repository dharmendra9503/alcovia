/**
 * Plain English for every code the system stores (job types, message types,
 * statuses, channels…). Staff never see a raw key: the admin panel, the clock
 * bar and the notes the worker writes on jobs all take their words from here,
 * so one wording is used everywhere and changed in one place.
 */
import { STAGE_LABELS, type Stage, isStage } from './stages.ts';

// ── People, channels, providers ──────────────────────────────────────────────

export const CHANNEL_LABELS: Record<string, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS', EMAIL: 'Email' };

/** "the parent", "the student", "the CRO" — for sentences. */
export const RECIPIENT_LABELS: Record<string, string> = {
  PARENT: 'the parent',
  STUDENT: 'the student',
  CRO: 'the CRO',
};

/** "Parent", "Student", "CRO" — for short labels. */
export const RECIPIENT_SHORT_LABELS: Record<string, string> = { PARENT: 'Parent', STUDENT: 'Student', CRO: 'CRO' };

export const ROLE_LABELS: Record<string, string> = { ADMIN: 'Admin', CRO: 'CRO', MENTOR: 'Mentor' };

/** Which company would carry the message (simulated in the demo). */
export const PROVIDER_LABELS: Record<string, string> = {
  WHATSAPP_CLOUD: 'WhatsApp Business',
  MSG91: 'MSG91 (SMS)',
  SES: 'Amazon SES (email)',
};

export const ENROLLMENT_SOURCE_LABELS: Record<string, string> = {
  RAZORPAY: 'Razorpay payment',
  ADMIN_TRIAL: 'Trial granted by staff',
};

// ── Messages ─────────────────────────────────────────────────────────────────

/** Short names for message types (filters, lists). */
export const MESSAGE_TYPE_LABELS: Record<string, string> = {
  PARENT_FORM_LINK: 'Form link',
  PARENT_FORM_REMINDER: 'Form reminder',
  APP_LINK: 'App link (parent)',
  APP_LINK_STUDENT: 'App link (student)',
  APP_INSTALL_REMINDER: 'Install reminder (parent)',
  APP_INSTALL_REMINDER_STUDENT: 'Install reminder (student)',
  ONBOARDING_NUDGE: 'Onboarding nudge',
  CRO_NEW_STUDENT: 'CRO: new student',
  CRO_STAGE_REMINDER: 'CRO: reminder sent',
  CRO_ESCALATION: 'CRO: action needed',
  STUDY_LOG_NUDGE_STUDENT: 'Study log nudge (student)',
  STUDY_LOG_NUDGE_PARENT: 'Study log nudge (parent)',
};

// ── Statuses ─────────────────────────────────────────────────────────────────

/** The same code can mean different things for a job and a message (PENDING). */
export type StatusKind = 'job' | 'message' | 'enrollment' | 'other';

const STATUS_LABELS: Record<StatusKind, Record<string, string>> = {
  job: {
    PENDING: 'Scheduled',
    RUNNING: 'Running now',
    DONE: 'Done',
    CANCELLED: 'Cancelled',
    FAILED: 'Failed',
  },
  message: {
    PENDING: 'Waiting',
    SENDING: 'Sending',
    ACCEPTED: 'Sent',
    DELIVERED: 'Delivered',
    READ: 'Read',
    FAILED: 'Failed',
    BOUNCED: 'Bounced',
    UNCONFIRMED: 'Not confirmed',
  },
  enrollment: {
    RECEIVED: 'Received',
    PROCESSED: 'Onboarding started',
    IGNORED: 'Ignored',
    FAILED: 'Failed',
    CREATED: 'Onboarding started',
    DUPLICATE_EVENT: 'Already received',
    ALREADY_ENROLLED: 'Already enrolled',
  },
  other: {
    OPEN: 'Open',
    RESOLVED: 'Resolved',
    DRAFT: 'Draft',
    PUBLISHED: 'Published',
    ARCHIVED: 'Archived',
  },
};

export function statusLabel(status: string, kind: StatusKind = 'other'): string {
  const known = STATUS_LABELS[kind][status] ?? STATUS_LABELS.other[status];
  if (known) return known;
  const words = status.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ── Jobs ─────────────────────────────────────────────────────────────────────

export function stageLabel(stage: unknown): string {
  return isStage(stage) ? STAGE_LABELS[stage] : String(stage ?? '');
}

interface JobPayloadWords {
  stage?: string;
  reminderNumber?: number;
  templateKey?: string;
  recipientType?: string;
  channels?: string[];
  attempt?: number;
  fallbackForNotificationId?: number | null;
}

/** Message names, short: "Form link", "New student alert". */
const MESSAGE_NAMES: Record<string, string> = {
  PARENT_FORM_LINK: 'Form link',
  PARENT_FORM_REMINDER: 'Form reminder',
  APP_LINK: 'App link',
  APP_LINK_STUDENT: 'App link',
  APP_INSTALL_REMINDER: 'Install-the-app reminder',
  APP_INSTALL_REMINDER_STUDENT: 'Install-the-app reminder',
  ONBOARDING_NUDGE: 'Finish-the-questions reminder',
  CRO_NEW_STUDENT: 'New student alert',
  CRO_STAGE_REMINDER: 'Reminder update',
  CRO_ESCALATION: 'Needs-attention alert',
  STUDY_LOG_NUDGE_STUDENT: 'Log-your-study reminder',
  STUDY_LOG_NUDGE_PARENT: 'No-study-logged note',
};

/** What a waiting stage is waiting for, as a reminder reason. */
const STILL_WAITING: Partial<Record<Stage, string>> = {
  PARENT_FORM_PENDING: 'Form not filled yet',
  APP_INSTALL_PENDING: 'App not installed yet',
  IN_APP_ONBOARDING: 'Questions not finished yet',
};

/**
 * Which channel is used, in words: the first one, and the backups only if it fails.
 *   ["WHATSAPP"] → "WhatsApp"
 *   ["WHATSAPP","SMS"] → "WhatsApp, or SMS if that fails"
 *   ["WHATSAPP","SMS","EMAIL"] → "WhatsApp, then SMS, then email if those fail"
 */
export function channelPlan(channels: readonly string[]): string {
  const names = channels.map(channel => (channel === 'EMAIL' ? 'email' : (CHANNEL_LABELS[channel] ?? channel)));
  if (names.length <= 1) return CHANNEL_LABELS[channels[0] ?? ''] ?? names[0] ?? '';
  if (names.length === 2) return `${names[0]}, or ${names[1]} if that fails`;
  return `${names.slice(0, -1).join(', then ')}, then ${names[names.length - 1]} if those fail`;
}

/** "the parent and the CRO" — a list of people for a sentence. */
export function peopleList(recipientTypes: readonly string[]): string {
  const people = recipientTypes.map(type => RECIPIENT_LABELS[type] ?? 'someone');
  if (people.length <= 1) return people[0] ?? 'no one';
  return `${people.slice(0, -1).join(', ')} and ${people[people.length - 1]}`;
}

/**
 * A short label for a job, read at a glance: who · what (how).
 *   "Parent · Form link (WhatsApp, or SMS if that fails)", "Reminder 2 of 3 · Form not filled yet".
 * `maxReminders` (from the reminder policy) adds "of 3", and turns the run after
 * the last reminder into "No reply → CRO takes over".
 */
export function describeJob(
  jobType: string,
  payload: Record<string, unknown> | null | undefined,
  options: { maxReminders?: number } = {}
): string {
  const p = (payload ?? {}) as JobPayloadWords;
  switch (jobType) {
    case 'SEND_PARENT_FORM_LINK':
      return 'Parent · Form link';
    case 'SEND_APP_LINK':
      return 'Parent & student · App link';
    case 'STAGE_REMINDER': {
      const n = p.reminderNumber ?? 1;
      const max = options.maxReminders;
      if (max !== undefined && n > max) return 'No reply → CRO takes over';
      const why = (isStage(p.stage) && STILL_WAITING[p.stage]) || 'Still waiting';
      return `Reminder ${n}${max ? ` of ${max}` : ''} · ${why}`;
    }
    case 'SEND_NOTIFICATION':
    case 'RETRY_NOTIFICATION': {
      const who = RECIPIENT_SHORT_LABELS[p.recipientType ?? ''] ?? 'Someone';
      const what = MESSAGE_NAMES[p.templateKey ?? ''] ?? 'Message';
      if (p.fallbackForNotificationId) return `${who} · ${what} (on the next channel)`;
      if ((p.attempt ?? 1) > 1) return `${who} · ${what} (try ${p.attempt})`;
      return `${who} · ${what}${p.channels?.length ? ` (${channelPlan(p.channels)})` : ''}`;
    }
    case 'ESCALATE_TO_CRO':
      return 'CRO takes over';
    case 'RECONCILE_PAYMENTS':
      return 'Check for missed payments';
    case 'RECOVER_STUCK_SENDS':
      return 'Check for stuck messages';
    case 'DAILY_ENGAGEMENT_CHECK':
      return 'Daily study check';
    default:
      return statusLabel(jobType);
  }
}

// ── Settings (audit log) ─────────────────────────────────────────────────────

export const SETTING_LABELS: Record<string, string> = {
  reminder_policy: 'Reminders',
  quiet_hours: 'Quiet hours',
  channel_order: 'Channel order',
  retry_delays_minutes: 'Retry delays',
  parent_form_link_expiry_days: 'Form link expiry',
  study_nudge_policy: 'Study nudges',
  is_automation_enabled: 'Automation',
  test_clock_offset_seconds: 'Demo clock',
  mock_channel_failures: 'Simulated channel failures',
};

/** A setting's value in words, e.g. channel order → "WhatsApp, then SMS, then Email". */
export function describeSettingValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return 'not set';
  const v = value as Record<string, unknown>;
  switch (key) {
    case 'channel_order': {
      const parts = Object.entries(v).map(([type, channels]) => {
        const order = (channels as string[]).map(channel => CHANNEL_LABELS[channel] ?? channel).join(', then ');
        return type === 'default' ? order : `${MESSAGE_TYPE_LABELS[type] ?? type}: ${order}`;
      });
      return parts.join('; ');
    }
    case 'quiet_hours':
      return `send only ${String(v.start)}–${String(v.end)}`;
    case 'retry_delays_minutes':
      return `${(value as number[]).join(', ')} min`;
    case 'parent_form_link_expiry_days':
      return `${String(value)} days`;
    case 'study_nudge_policy':
      return `at ${String(v.check_time)}: student after ${String(v.nudge_student_after_days)} d, parent on day ${String(v.nudge_parent_after_days)}, CRO from day ${String(v.escalate_after_days)} (no app use for ${String(v.inactive_in_app_days)} d)`;
    case 'is_automation_enabled':
      return value ? 'on' : 'off';
    case 'reminder_policy':
      return Object.entries(v)
        .map(([stage, policy]) => {
          const p = policy as { interval_hours: number; max_reminders: number };
          return `${stageLabel(stage)}: ${p.max_reminders} every ${p.interval_hours} h`;
        })
        .join('; ');
    case 'mock_channel_failures':
      return Object.entries(v)
        .map(
          ([channel, mode]) =>
            `${CHANNEL_LABELS[channel] ?? channel} ${mode === 'none' ? 'works' : `${String(mode)} failure`}`
        )
        .join(', ');
    case 'test_clock_offset_seconds': {
      const hours = Math.round(Number(value) / 3600);
      if (!hours) return 'real time';
      const days = Math.floor(hours / 24);
      return `${days ? `${days} d ` : ''}${hours % 24 ? `${hours % 24} h ` : ''}ahead`.trim();
    }
    default:
      return 'changed';
  }
}
