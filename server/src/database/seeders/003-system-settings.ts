import type { Transaction } from 'sequelize';

import { DEFAULT_SETTINGS } from '@alcovia/shared/settings.ts';

import { SystemSetting } from '#models/index.ts';
import { validateSettingValue } from '#modules/settings/settings.schemas.ts';

/** Seeds every setting with its default. Existing values are never overwritten. */
export async function seed(transaction: Transaction): Promise<string> {
  let created = 0;
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const validValue = validateSettingValue(key, value);
    const [, isNew] = await SystemSetting.findOrCreate({
      where: { setting_key: key },
      defaults: { setting_key: key, setting_value: validValue, updated_by_staff_id: null },
      transaction,
    });
    if (isNew) created += 1;
  }
  return `system_settings: ${created} created`;
}
