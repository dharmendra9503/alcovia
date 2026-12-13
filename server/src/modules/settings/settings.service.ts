import type { Transaction } from 'sequelize';

import type { SettingKey, SettingValues } from '@alcovia/shared/settings.ts';
import { DEFAULT_SETTINGS } from '@alcovia/shared/settings.ts';

import { SystemSetting } from '#models/index.ts';

import { validateSettingValue } from './settings.schemas.ts';

/**
 * The only code that reads `system_settings`.
 *
 * Business code should not call getSetting() directly for rules — it calls the
 * policy function that owns the rule (getReminderPolicy, getQuietHoursFor,
 * getChannelOrder…), which calls getSetting(). See docs/ARCHITECTURE.md.
 */
export async function getSetting<K extends SettingKey>(key: K, transaction?: Transaction): Promise<SettingValues[K]> {
  const row = await SystemSetting.findOne({ where: { setting_key: key }, transaction });
  if (!row) return DEFAULT_SETTINGS[key];
  return validateSettingValue(key, row.setting_value);
}

/** Validates, then saves. The caller is responsible for writing the staff audit log entry. */
export async function setSetting<K extends SettingKey>(
  key: K,
  value: unknown,
  staffId: number | null,
  transaction?: Transaction
): Promise<{ oldValue: SettingValues[K]; newValue: SettingValues[K] }> {
  const newValue = validateSettingValue(key, value);
  const oldValue = await getSetting(key, transaction);
  await SystemSetting.upsert(
    { setting_key: key, setting_value: newValue, updated_by_staff_id: staffId },
    { transaction, conflictFields: ['setting_key'] }
  );
  return { oldValue, newValue };
}
