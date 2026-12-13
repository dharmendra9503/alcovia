import type { Stage } from '@alcovia/shared/stages.ts';
import type { Channel, RecipientType, TemplateKey } from '@alcovia/shared/statuses.ts';

import type { TemplateVariables } from '#modules/templates/template-renderer.ts';

/**
 * job_payload of SEND_NOTIFICATION / RETRY_NOTIFICATION jobs: one message, to
 * one person. Retries and fallbacks are new jobs carrying the same payload with
 * a later channelIndex / attempt, so every try is saved and survives a restart.
 */
export interface SendNotificationPayload {
  templateKey: TemplateKey;
  recipientType: RecipientType;
  /** Limit the channels (e.g. the first form link: phone channels in one job, email in another). */
  channels?: Channel[];
  /** Where in the channel order to start (fallback moves it on). */
  channelIndex?: number;
  /** Try number on this channel (retry moves it on). */
  attempt?: number;
  fallbackForNotificationId?: number | null;
  /** Extra template values, e.g. { reminder_number: 2 }. */
  variables?: TemplateVariables;
  /** Dedupe key of the first job in this chain; follow-up jobs build their keys from it. */
  rootKey?: string;
  /**
   * Set when one message was split into parts (the first form link: phone + email).
   * A part that runs out of channels only escalates if no other part reached the person.
   */
  groupKey?: string;
  /** What to do once the message is accepted (Phase 3: schedule the next stage reminder). */
  afterSend?: { scheduleReminder?: { stage: Stage; reminderNumber: number } };
}
