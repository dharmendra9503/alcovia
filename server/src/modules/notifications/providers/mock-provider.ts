import { randomBytes } from 'crypto';

import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import type { Channel, ProviderName } from '@alcovia/shared/statuses.ts';

import { logger } from '#core/logger.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

import type { NotificationProvider, OutgoingMessage, SendResult } from './provider.ts';

const FAILURE_REASONS: Record<Channel, { temporary: string; permanent: string }> = {
  WHATSAPP: {
    temporary: 'WhatsApp Cloud API: rate limit hit (131056)',
    permanent: 'Number is not on WhatsApp (131026)',
  },
  SMS: { temporary: 'MSG91: gateway timeout', permanent: 'MSG91: invalid mobile number' },
  EMAIL: { temporary: 'SES: throttled', permanent: 'SES: hard bounce, mailbox does not exist' },
};

/**
 * Stands in for a real provider in the demo. Nothing leaves the machine; the
 * message is saved like a real one and shows in the outbox.
 * `mock_channel_failures` (test mode) makes a channel fail on purpose.
 */
export class MockProvider implements NotificationProvider {
  readonly isMock = true;
  readonly name: ProviderName;
  readonly channel: Channel;

  constructor(name: ProviderName, channel: Channel) {
    this.name = name;
    this.channel = channel;
  }

  async send(message: OutgoingMessage): Promise<SendResult> {
    const mode = (await getSetting(SETTING_KEYS.MOCK_CHANNEL_FAILURES))[this.channel];
    logger.info('mock_provider.send', { provider: this.name, to: message.to, reference: message.reference, mode });
    if (mode === 'temporary')
      return { outcome: 'FAILED', isPermanent: false, reason: FAILURE_REASONS[this.channel].temporary };
    if (mode === 'permanent')
      return { outcome: 'FAILED', isPermanent: true, reason: FAILURE_REASONS[this.channel].permanent };
    return {
      outcome: 'ACCEPTED',
      providerMessageId: `mock_${this.channel.toLowerCase()}_${randomBytes(8).toString('hex')}`,
    };
  }

  async lookupStatus(): Promise<null> {
    return null;
  }
}
