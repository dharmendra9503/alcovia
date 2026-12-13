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

/** What the message is, for sentences: "Send <phrase> to the parent". */
const MESSAGE_PHRASES: Record<string, string> = {
  PARENT_FORM_LINK: 'the parent form link',
  PARENT_FORM_REMINDER: 'a reminder to fill the parent form',
  APP_LINK: 'the app download link',
  APP_LINK_STUDENT: 'the app download link',
  APP_INSTALL_REMINDER: 'a reminder to install the app',
  APP_INSTALL_REMINDER_STUDENT: 'a reminder to install the app',
  ONBOARDING_NUDGE: 'a nudge to finish the onboarding questions',
  CRO_NEW_STUDENT: 'a “new student” alert',
  CRO_STAGE_REMINDER: 'an update that a reminder went out',
  CRO_ESCALATION: 'an alert that this student needs a human',
  STUDY_LOG_NUDGE_STUDENT: 'a nudge to log today’s study',
  STUDY_LOG_NUDGE_PARENT: 'a note that their child has not logged study',
};

export function messagePhrase(templateKey: string): string {
  return MESSAGE_PHRASES[templateKey] ?? 'a message';
}

/** Channel names inside a sentence ("by email"). */
const CHANNEL_IN_SENTENCE: Record<string, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS', EMAIL: 'email' };

/** ["WHATSAPP","SMS"] → "WhatsApp, then SMS". */
export function channelList(channels: readonly string[]): string {
  return channels.map(channel => CHANNEL_IN_SENTENCE[channel] ?? channel).join(', then ');
}

/** "the parent form link to the parent" — what + who. */
export function messageTo(templateKey: string, recipientType: string): string {
  return `${messagePhrase(templateKey)} to ${RECIPIENT_LABELS[recipientType] ?? 'someone'}`;
}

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

/** Why a stage sends reminders: "the parent form is not filled yet". */
const STAGE_WAITING_FOR: Partial<Record<Stage, string>> = {
  PARENT_FORM_PENDING: 'the parent form is not filled yet',
  APP_INSTALL_PENDING: 'the app is not installed yet',
  IN_APP_ONBOARDING: 'the onboarding questions are not finished',
};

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

/**
 * One sentence: what this job will do (or did).
 * `maxReminders` (from the reminder policy) lets a reminder say "2 of 3", and
 * the run after the last reminder say that it hands the student to the CRO.
 */
export function describeJob(
  jobType: string,
  payload: Record<string, unknown> | null | undefined,
  options: { maxReminders?: number } = {}
): string {
  const p = (payload ?? {}) as JobPayloadWords;
  switch (jobType) {
    case 'SEND_PARENT_FORM_LINK':
      return 'Send the parent form link to the parent';
    case 'SEND_APP_LINK':
      return 'Send the app download link to the parent and the student';
    case 'STAGE_REMINDER': {
      const n = p.reminderNumber ?? 1;
      const max = options.maxReminders;
      const why = (isStage(p.stage) && STAGE_WAITING_FOR[p.stage]) || 'the student has not moved on';
      if (max !== undefined && n > max) return `No reply after ${max} reminders: hand the student to the CRO`;
      return `Reminder ${n}${max ? ` of ${max}` : ''}, because ${why}`;
    }
    case 'SEND_NOTIFICATION':
    case 'RETRY_NOTIFICATION': {
      const what = messageTo(p.templateKey ?? '', p.recipientType ?? '');
      const how = p.channels?.length ? ` by ${channelList(p.channels)}` : '';
      if (p.fallbackForNotificationId) return `Send ${what} on the next channel (the last one failed)`;
      if ((p.attempt ?? 1) > 1) return `Try again (try ${p.attempt}): send ${what}${how}`;
      return `Send ${what}${how}`;
    }
    case 'ESCALATE_TO_CRO':
      return 'Hand the student to the CRO';
    case 'RECONCILE_PAYMENTS':
      return 'Check Razorpay for payments we missed';
    case 'RECOVER_STUCK_SENDS':
      return 'Check for messages stuck halfway through sending';
    case 'DAILY_ENGAGEMENT_CHECK':
      return 'Daily 7 PM check: nudge students who have not logged study';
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
    default: {
      const text = JSON.stringify(value);
      return text.length > 80 ? `${text.slice(0, 80)}…` : text;
    }
  }
}
