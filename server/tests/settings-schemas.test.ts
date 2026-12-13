import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_SETTINGS } from '@alcovia/shared/settings.ts';

import { validateSettingValue } from '#modules/settings/settings.schemas.ts';

describe('setting validation (A33)', () => {
  it('accepts every default value', () => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      assert.doesNotThrow(() => validateSettingValue(key, value), `default for ${key} should be valid`);
    }
  });

  it('accepts a per-message channel override (the "WhatsApp-first with email fallback" change)', () => {
    assert.doesNotThrow(() =>
      validateSettingValue('channel_order', {
        default: ['WHATSAPP', 'SMS', 'EMAIL'],
        PARENT_FORM_REMINDER: ['WHATSAPP', 'EMAIL'],
      })
    );
  });

  it('rejects invalid values with a readable message', () => {
    assert.throws(() => validateSettingValue('channel_order', { default: ['PIGEON'] }), /channel_order/);
    assert.throws(() =>
      validateSettingValue('quiet_hours', { start: '20:00', end: '08:00', timezone: 'Asia/Kolkata' })
    );
    assert.throws(() => validateSettingValue('quiet_hours', { start: '08:00', end: '20:00', timezone: 'Mars/Base' }));
    assert.throws(() =>
      validateSettingValue('reminder_policy', {
        PARENT_FORM_PENDING: { interval_hours: -4, max_reminders: 3, recipients: ['PARENT'] },
      })
    );
    assert.throws(() => validateSettingValue('not_a_setting', 1), /Unknown setting/);
  });
});
