import { JOB_TYPES, type JobType } from '@alcovia/shared/statuses.ts';

import { sendAppLinkHandler } from '#modules/notifications/handlers/send-app-link.handler.ts';
import { dailyEngagementCheckHandler } from '#modules/engagement/handlers/daily-engagement-check.handler.ts';
import { recoverStuckSendsHandler } from '#modules/notifications/handlers/recover-stuck-sends.handler.ts';
import { sendNotificationHandler } from '#modules/notifications/handlers/send-notification.handler.ts';
import { sendParentFormLinkHandler } from '#modules/notifications/handlers/send-parent-form-link.handler.ts';

import type { JobHandler } from '../job-handler.ts';
import { stageReminderHandler } from './stage-reminder.handler.ts';

/**
 * Job type → handler. Adding a job type: add it to JOB_TYPES
 * (shared/src/statuses.ts), write a handler, register it here.
 *
 * A job type with no handler yet is not failed: the runner puts it back for
 * later (an older worker may be running next to a newer API during a deploy).
 */
export const JOB_HANDLERS: Partial<Record<JobType, JobHandler>> = {
  [JOB_TYPES.SEND_PARENT_FORM_LINK]: sendParentFormLinkHandler,
  [JOB_TYPES.SEND_APP_LINK]: sendAppLinkHandler,
  [JOB_TYPES.SEND_NOTIFICATION]: sendNotificationHandler,
  // A retry is the same send, one attempt later; its own type makes retries easy to spot.
  [JOB_TYPES.RETRY_NOTIFICATION]: sendNotificationHandler,
  [JOB_TYPES.RECOVER_STUCK_SENDS]: recoverStuckSendsHandler,
  [JOB_TYPES.STAGE_REMINDER]: stageReminderHandler,
  [JOB_TYPES.DAILY_ENGAGEMENT_CHECK]: dailyEngagementCheckHandler,
};
