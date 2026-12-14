import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  channelPlan,
  describeJob,
  describeSettingValue,
  peopleList,
  statusLabel,
} from '@alcovia/shared/plain-words.ts';

describe('plain words for staff', () => {
  it('labels a reminder with its number and what is still missing', () => {
    const text = describeJob(
      'STAGE_REMINDER',
      { stage: 'PARENT_FORM_PENDING', reminderNumber: 2 },
      { maxReminders: 3 }
    );
    assert.equal(text, 'Reminder 2 of 3 · Form not filled yet');
  });

  it('says the run after the last reminder hands over to the CRO', () => {
    const text = describeJob(
      'STAGE_REMINDER',
      { stage: 'APP_INSTALL_PENDING', reminderNumber: 4 },
      { maxReminders: 3 }
    );
    assert.equal(text, 'No reply → CRO takes over');
  });

  it('labels a message as who · what (channels)', () => {
    const text = describeJob('SEND_NOTIFICATION', {
      templateKey: 'PARENT_FORM_LINK',
      recipientType: 'PARENT',
      channels: ['WHATSAPP', 'SMS'],
    });
    assert.equal(text, 'Parent · Form link (WhatsApp, or SMS if that fails)');
  });

  it('describes retries and fallbacks', () => {
    const retry = describeJob('RETRY_NOTIFICATION', { templateKey: 'APP_LINK', recipientType: 'STUDENT', attempt: 2 });
    assert.equal(retry, 'Student · App link (try 2)');
    const fallback = describeJob('SEND_NOTIFICATION', {
      templateKey: 'APP_LINK',
      recipientType: 'PARENT',
      fallbackForNotificationId: 7,
    });
    assert.equal(fallback, 'Parent · App link (on the next channel)');
  });

  it('explains channels as "first, and the backups only if it fails"', () => {
    assert.equal(channelPlan(['WHATSAPP']), 'WhatsApp');
    assert.equal(channelPlan(['WHATSAPP', 'SMS']), 'WhatsApp, or SMS if that fails');
    assert.equal(channelPlan(['WHATSAPP', 'SMS', 'EMAIL']), 'WhatsApp, then SMS, then email if those fail');
  });

  it('lists people for a sentence', () => {
    assert.equal(peopleList(['PARENT', 'CRO']), 'the parent and the CRO');
    assert.equal(peopleList(['PARENT', 'STUDENT', 'CRO']), 'the parent, the student and the CRO');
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
