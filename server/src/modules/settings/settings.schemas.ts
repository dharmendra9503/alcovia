import { z } from 'zod';

import { SETTING_KEYS, type SettingKey, type SettingValues } from '@alcovia/shared/settings.ts';
import { CHANNEL_LIST, RECIPIENT_TYPE_LIST } from '@alcovia/shared/statuses.ts';

/**
 * One validation schema per setting key. MySQL can't check the shape of
 * a JSON value, so every write goes through validateSettingValue() first.
 * Adding a setting = add its key in shared/src/settings.ts + a schema here.
 */

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');
const channel = z.enum(CHANNEL_LIST as [string, ...string[]]);
const recipientType = z.enum(RECIPIENT_TYPE_LIST as [string, ...string[]]);

const stagePolicy = z.object({
  interval_hours: z.number().positive().max(72),
  max_reminders: z.number().int().min(0).max(20),
  recipients: z.array(recipientType).min(1),
});

export const SETTING_SCHEMAS: Record<SettingKey, z.ZodType> = {
  [SETTING_KEYS.REMINDER_POLICY]: z.object({
    PARENT_FORM_PENDING: stagePolicy.optional(),
    APP_INSTALL_PENDING: stagePolicy.optional(),
    IN_APP_ONBOARDING: stagePolicy.optional(),
  }),
  [SETTING_KEYS.QUIET_HOURS]: z
    .object({
      start: time,
      end: time,
      timezone: z.string().refine(tz => {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      }, 'Unknown timezone'),
    })
    .refine(w => w.start < w.end, 'start must be before end'),
  [SETTING_KEYS.CHANNEL_ORDER]: z.object({ default: z.array(channel).min(1) }).catchall(z.array(channel).min(1)),
  [SETTING_KEYS.RETRY_DELAYS_MINUTES]: z.array(z.number().int().positive().max(1440)).min(1).max(10),
  [SETTING_KEYS.PARENT_FORM_LINK_EXPIRY_DAYS]: z.number().int().min(1).max(60),
  [SETTING_KEYS.STUDY_NUDGE_POLICY]: z
    .object({
      check_time: time,
      nudge_student_after_days: z.number().int().min(1).max(30),
      nudge_parent_after_days: z.number().int().min(1).max(30),
      escalate_after_days: z.number().int().min(1).max(60),
      inactive_in_app_days: z.number().int().min(1).max(60),
    })
    .refine(p => p.nudge_student_after_days <= p.nudge_parent_after_days, 'The student is nudged before the parent')
    .refine(p => p.nudge_parent_after_days < p.escalate_after_days, 'The parent is told before the CRO is called'),
  [SETTING_KEYS.IS_AUTOMATION_ENABLED]: z.boolean(),
  [SETTING_KEYS.TEST_CLOCK_OFFSET_SECONDS]: z.number().int().min(0),
  [SETTING_KEYS.MOCK_CHANNEL_FAILURES]: z.object({
    WHATSAPP: z.enum(['none', 'temporary', 'permanent']),
    SMS: z.enum(['none', 'temporary', 'permanent']),
    EMAIL: z.enum(['none', 'temporary', 'permanent']),
  }),
};

export function isSettingKey(key: string): key is SettingKey {
  return key in SETTING_SCHEMAS;
}

/** Throws a readable error if the value is not valid for this key. */
export function validateSettingValue<K extends SettingKey>(key: K | string, value: unknown): SettingValues[K] {
  if (!isSettingKey(key)) throw new Error(`Unknown setting "${key}"`);
  const result = SETTING_SCHEMAS[key].safeParse(value);
  if (!result.success) {
    const issues = result.error.issues.map(issue => `${issue.path.join('.') || key}: ${issue.message}`).join('; ');
    throw new Error(`Invalid value for setting "${key}": ${issues}`);
  }
  return result.data as SettingValues[K];
}
