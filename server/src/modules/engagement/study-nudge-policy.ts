import { SETTING_KEYS, type StudyNudgePolicy } from '@alcovia/shared/settings.ts';

import { getSetting } from '#modules/settings/settings.service.ts';

/**
 * The ONLY place that reads the Stage 6 study-log rules (golden rule 1):
 * when the daily check runs, and after how many days without a log the
 * student, the parent and the CRO hear about it. Edited in Settings → Study nudges.
 */
export async function getStudyNudgePolicy(): Promise<StudyNudgePolicy> {
  return getSetting(SETTING_KEYS.STUDY_NUDGE_POLICY);
}
