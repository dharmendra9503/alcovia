import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STAGES } from '@alcovia/shared/stages.ts';

import { nextReminderJob, reminderTemplateFor } from '#modules/scheduler/reminder-plan.ts';

describe('reminder plan (scheduler/reminder-plan.ts)', () => {
  it('picks the right message per stage and person', () => {
    assert.equal(reminderTemplateFor(STAGES.PARENT_FORM_PENDING, 'PARENT'), 'PARENT_FORM_REMINDER');
    assert.equal(reminderTemplateFor(STAGES.PARENT_FORM_PENDING, 'CRO'), 'CRO_STAGE_REMINDER');
    assert.equal(reminderTemplateFor(STAGES.PARENT_FORM_PENDING, 'STUDENT'), null);
    assert.equal(reminderTemplateFor(STAGES.APP_INSTALL_PENDING, 'PARENT'), 'APP_INSTALL_REMINDER');
    assert.equal(reminderTemplateFor(STAGES.APP_INSTALL_PENDING, 'STUDENT'), 'APP_INSTALL_REMINDER_STUDENT');
    assert.equal(reminderTemplateFor(STAGES.IN_APP_ONBOARDING, 'STUDENT'), 'ONBOARDING_NUDGE');
    assert.equal(reminderTemplateFor(STAGES.IN_APP_ONBOARDING, 'PARENT'), null);
  });

  it('schedules reminder N one interval after the real send time (A56)', () => {
    // link held overnight, sent 08:12 IST → reminder 1 at 12:12 IST, not 4 h after the payment
    const sentAt = new Date('2026-12-14T02:42:00Z');
    const job = nextReminderJob({
      studentId: 9,
      stage: STAGES.PARENT_FORM_PENDING,
      reminderNumber: 1,
      from: sentAt,
      intervalHours: 4,
    });
    assert.equal(job.runAt.toISOString(), '2026-12-14T06:42:00.000Z');
    assert.equal(job.dedupeKey, 'STAGE_REMINDER:student:9:PARENT_FORM_PENDING:1');
    assert.equal(job.expectedStudentStage, STAGES.PARENT_FORM_PENDING);
    assert.deepEqual(job.payload, { stage: STAGES.PARENT_FORM_PENDING, reminderNumber: 1 });
  });

  it('supports fractional intervals (e.g. 1.5 h)', () => {
    const job = nextReminderJob({
      studentId: 1,
      stage: STAGES.IN_APP_ONBOARDING,
      reminderNumber: 2,
      from: new Date('2026-12-14T00:00:00Z'),
      intervalHours: 1.5,
    });
    assert.equal(job.runAt.toISOString(), '2026-12-14T01:30:00.000Z');
  });
});
