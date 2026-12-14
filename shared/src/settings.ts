import type { Stage } from './stages.ts';
import type { Channel, RecipientType } from './statuses.ts';

/**
 * Admin-editable settings (table `system_settings`, Eraser section 02 / 08).
 *
 * Each key is read by exactly ONE policy function on the server (see the
 * comments). Nothing else reads these settings directly — that is what keeps
 * live change requests to a one-function change.
 */

export const SETTING_KEYS = {
  REMINDER_POLICY: 'reminder_policy', // read by getReminderPolicy(stage)
  QUIET_HOURS: 'quiet_hours', // read by getQuietHoursFor(recipient)
  CHANNEL_ORDER: 'channel_order', // read by getChannelOrder(recipientType, messageType)
  RETRY_DELAYS_MINUTES: 'retry_delays_minutes', // read by the notification sender
  PARENT_FORM_LINK_EXPIRY_DAYS: 'parent_form_link_expiry_days', // read by parent form links
  STUDY_NUDGE_POLICY: 'study_nudge_policy', // read by getStudyNudgePolicy() (Stage 6)
  IS_AUTOMATION_ENABLED: 'is_automation_enabled', // read by the worker before every job
  TEST_CLOCK_OFFSET_SECONDS: 'test_clock_offset_seconds', // read by clock.now() (test mode only)
  MOCK_CHANNEL_FAILURES: 'mock_channel_failures', // read by the mock providers (test mode only)
} as const;
export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

export interface StageReminderPolicy {
  interval_hours: number;
  max_reminders: number;
  recipients: RecipientType[];
}

/** Only waiting stages have reminders. */
export type ReminderPolicySetting = Partial<Record<Stage, StageReminderPolicy>>;

export interface QuietHoursWindow {
  /** "HH:mm" in `timezone`, inclusive. */
  start: string;
  /** "HH:mm" in `timezone`, exclusive (a message due exactly at `end` is moved). */
  end: string;
  /** IANA timezone, e.g. "Asia/Kolkata". */
  timezone: string;
}

/**
 * Stage 6 — the daily study-log check (A77). Days are "days in a row without a
 * study log". The CRO is only called when the student has ALSO not opened the
 * app for `inactive_in_app_days`; a student who still opens the app gets another
 * student nudge instead (they're around — a person isn't needed yet).
 */
export interface StudyNudgePolicy {
  /** "HH:mm" IST — when the daily check runs. */
  check_time: string;
  nudge_student_after_days: number;
  /** The parent is told once, on exactly this day. */
  nudge_parent_after_days: number;
  escalate_after_days: number;
  inactive_in_app_days: number;
}

/** `default` plus optional per-message-type overrides (keyed by template key). */
export type ChannelOrderSetting = { default: Channel[] } & Record<string, Channel[]>;

/**
 * Test mode: make a mock provider fail on purpose, to show retries and fallback.
 * temporary = retried on the same channel; permanent = straight to the next channel.
 */
export type MockFailureMode = 'none' | 'temporary' | 'permanent';
export type MockChannelFailuresSetting = Record<Channel, MockFailureMode>;

export interface SettingValues {
  reminder_policy: ReminderPolicySetting;
  quiet_hours: QuietHoursWindow;
  channel_order: ChannelOrderSetting;
  retry_delays_minutes: number[];
  parent_form_link_expiry_days: number;
  study_nudge_policy: StudyNudgePolicy;
  is_automation_enabled: boolean;
  test_clock_offset_seconds: number;
  mock_channel_failures: MockChannelFailuresSetting;
}

/** Defaults seeded on first setup (A73, A57, A25, A22, A14). */
export const DEFAULT_SETTINGS: SettingValues = {
  reminder_policy: {
    PARENT_FORM_PENDING: { interval_hours: 4, max_reminders: 3, recipients: ['PARENT', 'CRO'] },
    APP_INSTALL_PENDING: { interval_hours: 4, max_reminders: 3, recipients: ['PARENT', 'STUDENT', 'CRO'] },
    IN_APP_ONBOARDING: { interval_hours: 4, max_reminders: 2, recipients: ['STUDENT'] },
  },
  quiet_hours: { start: '08:00', end: '20:00', timezone: 'Asia/Kolkata' },
  channel_order: { default: ['WHATSAPP', 'SMS', 'EMAIL'] },
  retry_delays_minutes: [1, 5, 15],
  parent_form_link_expiry_days: 7,
  study_nudge_policy: {
    check_time: '19:00',
    nudge_student_after_days: 1,
    nudge_parent_after_days: 2,
    escalate_after_days: 3,
    inactive_in_app_days: 3,
  },
  is_automation_enabled: true,
  test_clock_offset_seconds: 0,
  mock_channel_failures: { WHATSAPP: 'none', SMS: 'none', EMAIL: 'none' },
};
