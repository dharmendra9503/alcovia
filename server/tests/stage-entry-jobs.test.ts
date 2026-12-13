import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STAGES } from '@alcovia/shared/stages.ts';
import { JOB_TYPES } from '@alcovia/shared/statuses.ts';

import { buildStageEntryJobs } from '#modules/students/stage-entry-jobs.ts';

// 23:00 IST payment: the form link job is due now (it applies quiet hours per recipient
// when it runs); the CRO alert waits for the CRO's allowed time.
const now = new Date('2026-12-13T17:30:00Z');
const croAllowedAt = new Date('2026-12-14T02:30:00Z');

describe('buildStageEntryJobs (students/stage-entry-jobs.ts)', () => {
  it('parent form pending: send the form link now and alert the CRO in allowed hours', () => {
    const jobs = buildStageEntryJobs(STAGES.PARENT_FORM_PENDING, {
      studentId: 7,
      now,
      croAllowedAt,
      reminderIntervalHours: 4,
    });
    assert.deepEqual(
      jobs.map(job => [job.jobType, job.dedupeKey, job.runAt.toISOString(), job.expectedStudentStage]),
      [
        [
          JOB_TYPES.SEND_PARENT_FORM_LINK,
          'SEND_PARENT_FORM_LINK:student:7',
          now.toISOString(),
          STAGES.PARENT_FORM_PENDING,
        ],
        [JOB_TYPES.SEND_NOTIFICATION, 'SEND_NOTIFICATION:CRO_NEW_STUDENT:student:7', croAllowedAt.toISOString(), null],
      ]
    );
  });

  it('app install pending: send the app link', () => {
    const jobs = buildStageEntryJobs(STAGES.APP_INSTALL_PENDING, {
      studentId: 7,
      now,
      croAllowedAt,
      reminderIntervalHours: 4,
    });
    assert.deepEqual(
      jobs.map(job => job.jobType),
      [JOB_TYPES.SEND_APP_LINK]
    );
  });

  it('dedupe keys are stable, so running the entry twice cannot create two jobs', () => {
    const first = buildStageEntryJobs(STAGES.PARENT_FORM_PENDING, {
      studentId: 7,
      now,
      croAllowedAt,
      reminderIntervalHours: 4,
    });
    const second = buildStageEntryJobs(STAGES.PARENT_FORM_PENDING, {
      studentId: 7,
      now: new Date(),
      croAllowedAt,
      reminderIntervalHours: 4,
    });
    assert.deepEqual(
      first.map(job => job.dedupeKey),
      second.map(job => job.dedupeKey)
    );
  });

  it('in-app onboarding starts the reminder chain on entry (no first message)', () => {
    const jobs = buildStageEntryJobs(STAGES.IN_APP_ONBOARDING, {
      studentId: 7,
      now,
      croAllowedAt,
      reminderIntervalHours: 4,
    });
    assert.deepEqual(
      jobs.map(job => [job.jobType, job.dedupeKey, job.runAt.toISOString()]),
      [[JOB_TYPES.STAGE_REMINDER, 'STAGE_REMINDER:student:7:IN_APP_ONBOARDING:1', '2026-12-13T21:30:00.000Z']]
    );
  });

  it('active and closed schedule nothing', () => {
    for (const stage of [STAGES.ACTIVE, STAGES.CLOSED]) {
      assert.deepEqual(buildStageEntryJobs(stage, { studentId: 7, now, croAllowedAt, reminderIntervalHours: 4 }), []);
    }
  });
});
