import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import type { Channel, RecipientType, TemplateKey } from '@alcovia/shared/statuses.ts';

import { getSetting } from '#modules/settings/settings.service.ts';

/**
 * The ONLY place that decides the order channels are tried in (golden rule 1).
 *
 * Today: `channel_order[templateKey]` if set, else `channel_order.default`
 * (WhatsApp → SMS → email). Live change "WhatsApp first, then email" =
 * set `channel_order.default` (or one message type) in the admin panel; a rule
 * per recipient type (e.g. CROs on email first) = change only this function.
 */
export async function getChannelOrder(_recipientType: RecipientType, templateKey: TemplateKey): Promise<Channel[]> {
  const setting = await getSetting(SETTING_KEYS.CHANNEL_ORDER);
  return setting[templateKey] ?? setting.default;
}
