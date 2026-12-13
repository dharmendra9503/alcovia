import { CHANNELS, PROVIDER_NAMES, type Channel } from '@alcovia/shared/statuses.ts';

import { config } from '#config/env.config.ts';

import { MockProvider } from './mock-provider.ts';
import type { NotificationProvider } from './provider.ts';

/**
 * Channel → provider. NOTIFICATION_PROVIDER_MODE=mock (the demo) uses mocks
 * with the real providers' names; `live` would plug in MSG91 / WhatsApp Cloud /
 * SES adapters with the same interface (not part of v1 — A79).
 */
const mockProviders: Record<Channel, NotificationProvider> = {
  [CHANNELS.WHATSAPP]: new MockProvider(PROVIDER_NAMES.WHATSAPP_CLOUD, CHANNELS.WHATSAPP),
  [CHANNELS.SMS]: new MockProvider(PROVIDER_NAMES.MSG91, CHANNELS.SMS),
  [CHANNELS.EMAIL]: new MockProvider(PROVIDER_NAMES.SES, CHANNELS.EMAIL),
};

export function getProvider(channel: Channel): NotificationProvider {
  if (config.get('NOTIFICATION_PROVIDER_MODE') === 'live') {
    throw new Error('Live providers are not configured in this build (NOTIFICATION_PROVIDER_MODE=mock)');
  }
  return mockProviders[channel];
}

export function getProviderByName(name: string): NotificationProvider | null {
  return Object.values(mockProviders).find(provider => provider.name === name) ?? null;
}
