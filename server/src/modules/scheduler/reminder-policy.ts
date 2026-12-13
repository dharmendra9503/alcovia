import { SETTING_KEYS, type StageReminderPolicy } from '@alcovia/shared/settings.ts';
import type { Stage } from '@alcovia/shared/stages.ts';

import { getSetting } from '#modules/settings/settings.service.ts';

/**
 * The ONLY place that reads the reminder rules (golden rule 1).
 * Interval, how many reminders, and who gets them, per waiting stage.
 * null = this stage has no reminders.
 *
 * Live change "remind every 6 hours in stage 2" = change the setting in the
 * admin panel; a rule such as "trial students get fewer reminders" = change
 * only this function (it already receives the stage; pass the student too).
 */
export async function getReminderPolicy(stage: Stage): Promise<StageReminderPolicy | null> {
  const policies = await getSetting(SETTING_KEYS.REMINDER_POLICY);
  return policies[stage] ?? null;
}
