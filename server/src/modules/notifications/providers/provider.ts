import type { Channel, ProviderName } from '@alcovia/shared/statuses.ts';

import type { RenderedMessage } from '#modules/templates/templates.service.ts';

/**
 * Every messaging provider (MSG91, WhatsApp Cloud API, Amazon SES — or the
 * mocks) looks the same to the sender. Adding a channel or swapping a provider
 * = one new class behind this interface (docs/HOW-TO.md).
 */
export interface OutgoingMessage {
  to: string;
  message: RenderedMessage;
  /** Our notifications.idempotency_key: providers that support it use it to drop repeats. */
  reference: string;
}

export type SendResult =
  | { outcome: 'ACCEPTED'; providerMessageId: string }
  /** permanent = will never work (bad number, bounced email); temporary = try again later (timeout, rate limit). */
  | { outcome: 'FAILED'; isPermanent: boolean; reason: string };

export interface NotificationProvider {
  readonly name: ProviderName;
  readonly channel: Channel;
  /** Mock providers report "delivered" straight away; real ones send a status webhook later. */
  readonly isMock: boolean;
  send(message: OutgoingMessage): Promise<SendResult>;
  /** After a crash: did this message go out? null = the provider can't tell us. */
  lookupStatus(reference: string): Promise<'ACCEPTED' | 'FAILED' | null>;
}
