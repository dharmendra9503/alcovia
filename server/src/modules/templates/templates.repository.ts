import type { Channel, TemplateKey } from '@alcovia/shared/statuses.ts';

import {
  NotificationTemplate,
  NotificationTemplateEmailDetail,
  NotificationTemplateSmsDetail,
  NotificationTemplateWhatsappDetail,
} from '#models/index.ts';

/** The active template for a message type on one channel, with its channel details. */
export function findActiveTemplate(templateKey: TemplateKey, channel: Channel) {
  return NotificationTemplate.findOne({
    where: { template_key: templateKey, channel, is_active: true },
    include: [
      { model: NotificationTemplateSmsDetail, as: 'smsDetail' },
      { model: NotificationTemplateWhatsappDetail, as: 'whatsappDetail' },
      { model: NotificationTemplateEmailDetail, as: 'emailDetail' },
    ],
  });
}

/** Channels that have an active template for this message type (e.g. no email for student nudges). */
export async function findChannelsWithTemplate(templateKey: TemplateKey): Promise<Channel[]> {
  const rows = await NotificationTemplate.findAll({
    where: { template_key: templateKey, is_active: true },
    attributes: ['channel'],
  });
  return rows.map(row => row.channel);
}
