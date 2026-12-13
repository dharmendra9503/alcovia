import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeJob, describeSettingValue, statusLabel } from '@alcovia/shared/plain-words.ts';

describe('plain words for staff', () => {
  it('describes a reminder with its number and the reason', () => {
    const text = describeJob(
      'STAGE_REMINDER',
      { stage: 'PARENT_FORM_PENDING', reminderNumber: 2 },
      { maxReminders: 3 }
    );
    assert.equal(text, 'Reminder 2 of 3, because the parent form is not filled yet');
  });

  it('says the run after the last reminder hands over to the CRO', () => {
    const text = describeJob(
      'STAGE_REMINDER',
      { stage: 'APP_INSTALL_PENDING', reminderNumber: 4 },
      { maxReminders: 3 }
    );
    assert.equal(text, 'No reply after 3 reminders: hand the student to the CRO');
  });

  it('describes a message by what, who and which channels', () => {
    const text = describeJob('SEND_NOTIFICATION', {
      templateKey: 'PARENT_FORM_LINK',
      recipientType: 'PARENT',
      channels: ['WHATSAPP', 'SMS'],
    });
    assert.equal(text, 'Send the parent form link to the parent by WhatsApp, then SMS');
  });

  it('describes retries and fallbacks', () => {
    const retry = describeJob('RETRY_NOTIFICATION', { templateKey: 'APP_LINK', recipientType: 'STUDENT', attempt: 2 });
    assert.equal(retry, 'Try again (try 2): send the app download link to the student');
    const fallback = describeJob('SEND_NOTIFICATION', {
      templateKey: 'APP_LINK',
      recipientType: 'PARENT',
      fallbackForNotificationId: 7,
    });
    assert.equal(fallback, 'Send the app download link to the parent on the next channel (the last one failed)');
  });

  it('never shows a raw key, even for an unknown job type', () => {
    assert.equal(describeJob('SOME_NEW_JOB', null), 'Some new job');
  });

  it('uses different words for the same status code on jobs and messages', () => {
    assert.equal(statusLabel('PENDING', 'job'), 'Scheduled');
    assert.equal(statusLabel('PENDING', 'message'), 'Waiting');
    assert.equal(statusLabel('UNCONFIRMED', 'message'), 'Not confirmed');
    assert.equal(statusLabel('DUPLICATE_EVENT', 'enrollment'), 'Already received');
  });

  it('describes setting values for the audit log', () => {
    assert.equal(describeSettingValue('channel_order', { default: ['WHATSAPP', 'EMAIL'] }), 'WhatsApp, then Email');
    assert.equal(describeSettingValue('retry_delays_minutes', [1, 5, 15]), '1, 5, 15 min');
    assert.equal(describeSettingValue('is_automation_enabled', false), 'off');
  });
});
