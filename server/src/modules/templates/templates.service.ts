import { CHANNELS, type Channel, type TemplateKey } from '@alcovia/shared/statuses.ts';

import type { NotificationTemplateEmailDetailModel } from '#models/NotificationTemplateEmailDetail.ts';
import type { NotificationTemplateSmsDetailModel } from '#models/NotificationTemplateSmsDetail.ts';
import type { NotificationTemplateWhatsappDetailModel } from '#models/NotificationTemplateWhatsappDetail.ts';

import {
  fillPlaceholders,
  placeholdersIn,
  smsPartCount,
  whatsappSlotValues,
  type TemplateVariables,
} from './template-renderer.ts';
import { findActiveTemplate } from './templates.repository.ts';

/**
 * The exact message for one channel, ready to save and send.
 * Saved as-is in notification_<channel>_details, so history shows what was
 * really sent even if the template is edited later.
 */
export type RenderedMessage =
  | { channel: 'SMS'; templateId: number; senderId: string; dltTemplateId: string; text: string; partCount: number }
  | {
      channel: 'WHATSAPP';
      templateId: number;
      templateName: string;
      language: string;
      slotValues: Record<string, string>;
      text: string;
    }
  | { channel: 'EMAIL'; templateId: number; fromAddress: string; subject: string; html: string; text: string };

export class TemplateNotFoundError extends Error {
  constructor(templateKey: string, channel: string) {
    super(`No active ${channel} template for ${templateKey}`);
    this.name = 'TemplateNotFoundError';
  }
}

/**
 * Renders one message. `getVariables` receives the placeholder names the
 * template uses, so expensive values (a form link) are only built when needed.
 */
export async function renderMessage(
  templateKey: TemplateKey,
  channel: Channel,
  getVariables: (needed: string[]) => Promise<TemplateVariables>
): Promise<RenderedMessage> {
  const template = await findActiveTemplate(templateKey, channel);
  if (!template) throw new TemplateNotFoundError(templateKey, channel);
  const loaded = template as typeof template & {
    smsDetail: NotificationTemplateSmsDetailModel | null;
    whatsappDetail: NotificationTemplateWhatsappDetailModel | null;
    emailDetail: NotificationTemplateEmailDetailModel | null;
  };
  const texts = [
    loaded.smsDetail?.message_text,
    loaded.emailDetail?.subject,
    loaded.emailDetail?.text_body,
    loaded.emailDetail?.html_body,
    ...Object.values(loaded.whatsappDetail?.variable_mapping ?? {}).map(name => `{{${name}}}`),
  ];
  const variables = await getVariables(placeholdersIn(texts.filter(Boolean).join(' ')));

  if (channel === CHANNELS.SMS && loaded.smsDetail) {
    const text = fillPlaceholders(loaded.smsDetail.message_text, variables);
    return {
      channel,
      templateId: template.id,
      senderId: loaded.smsDetail.sender_id,
      dltTemplateId: loaded.smsDetail.dlt_template_id,
      text,
      partCount: smsPartCount(text),
    };
  }
  if (channel === CHANNELS.WHATSAPP && loaded.whatsappDetail) {
    const detail = loaded.whatsappDetail;
    const slotValues = whatsappSlotValues(detail.variable_mapping, variables);
    return {
      channel,
      templateId: template.id,
      templateName: detail.whatsapp_template_name,
      language: detail.template_language,
      slotValues,
      text: detail.preview_text.replace(/\{\{(\d+)\}\}/g, (_match, slot: string) => slotValues[slot]),
    };
  }
  if (channel === CHANNELS.EMAIL && loaded.emailDetail) {
    const detail = loaded.emailDetail;
    return {
      channel,
      templateId: template.id,
      fromAddress: detail.from_address,
      subject: fillPlaceholders(detail.subject, variables),
      html: fillPlaceholders(detail.html_body, variables, { html: true }),
      text: fillPlaceholders(detail.text_body, variables),
    };
  }
  throw new TemplateNotFoundError(templateKey, channel);
}
