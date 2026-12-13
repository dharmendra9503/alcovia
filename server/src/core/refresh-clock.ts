import { SETTING_KEYS } from '@alcovia/shared/settings.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

/** Reloads the fast-forward offset from the database into clock (test mode only). */
export async function refreshClock(): Promise<void> {
  if (!config.get('TEST_MODE')) return;
  clock.setOffsetSeconds(await getSetting(SETTING_KEYS.TEST_CLOCK_OFFSET_SECONDS));
}
