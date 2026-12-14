import type { Transaction } from 'sequelize';

import { CHANNELS, TEMPLATE_KEYS, type Channel, type TemplateKey } from '@alcovia/shared/statuses.ts';

import {
  NotificationTemplate,
  NotificationTemplateEmailDetail,
  NotificationTemplateSmsDetail,
  NotificationTemplateWhatsappDetail,
} from '#models/index.ts';

/**
 * Default message text. Placeholders use {{name}} and are filled from the
 * template variables of each send (see modules/templates when built).
 *
 * DLT template IDs and WhatsApp template names are demo values: in production
 * each one must be registered on the DLT portal / approved by Meta (A88).
 */
type TemplateDefinition = {
  key: TemplateKey;
  channels: Channel[];
  text: string;
  emailSubject: string;
};

const ALL = [CHANNELS.WHATSAPP, CHANNELS.SMS, CHANNELS.EMAIL];
const PHONE_ONLY = [CHANNELS.WHATSAPP, CHANNELS.SMS];

const templates: TemplateDefinition[] = [
  {
    key: TEMPLATE_KEYS.PARENT_FORM_LINK,
    channels: ALL,
    text: "Hi {{parent_name}}, welcome to Alcovia! Please complete {{student_name}}'s onboarding form: {{form_link}}",
    emailSubject: "Welcome to Alcovia – complete {{student_name}}'s onboarding",
  },
  {
    key: TEMPLATE_KEYS.PARENT_FORM_REMINDER,
    channels: ALL,
    text: "Hi {{parent_name}}, a quick reminder to complete {{student_name}}'s Alcovia onboarding form: {{form_link}}",
    emailSubject: "Reminder: {{student_name}}'s Alcovia onboarding form",
  },
  {
    key: TEMPLATE_KEYS.CRO_NEW_STUDENT,
    channels: ALL,
    text: 'New student {{student_name}} has entered onboarding (parent: {{parent_name}}). The form link has been sent.',
    emailSubject: 'New student: {{student_name}}',
  },
  {
    key: TEMPLATE_KEYS.CRO_STAGE_REMINDER,
    channels: ALL,
    text: 'For your info: reminder {{reminder_number}} was sent for {{student_name}}, who is still at "{{stage_label}}". No action needed yet. We will alert you if they do not respond.',
    emailSubject: 'For your info: reminder {{reminder_number}} sent for {{student_name}}',
  },
  {
    key: TEMPLATE_KEYS.APP_LINK,
    channels: ALL,
    text: "Hi {{recipient_name}}, {{student_name}}'s onboarding form is done! Download the Alcovia app: {{app_link}}",
    emailSubject: 'Download the Alcovia app for {{student_name}}',
  },
  {
    key: TEMPLATE_KEYS.APP_INSTALL_REMINDER,
    channels: ALL,
    text: "Hi {{recipient_name}}, {{student_name}} hasn't logged in to the Alcovia app yet. Download it here: {{app_link}}",
    emailSubject: 'Reminder: install the Alcovia app for {{student_name}}',
  },
  {
    key: TEMPLATE_KEYS.APP_LINK_STUDENT,
    channels: PHONE_ONLY,
    text: 'Hi {{student_name}}, welcome to Alcovia! Download the app here: {{app_link}} Then log in with this mobile number.',
    emailSubject: 'Your Alcovia app',
  },
  {
    key: TEMPLATE_KEYS.APP_INSTALL_REMINDER_STUDENT,
    channels: PHONE_ONLY,
    text: "Hi {{student_name}}, you haven't logged in to the Alcovia app yet. Download it here: {{app_link}}",
    emailSubject: 'Log in to the Alcovia app',
  },
  {
    key: TEMPLATE_KEYS.ONBOARDING_NUDGE,
    channels: PHONE_ONLY,
    text: 'Hi {{student_name}}, finish your Alcovia onboarding questions in the app. It only takes 2 minutes!',
    emailSubject: 'Finish your Alcovia onboarding',
  },
  {
    key: TEMPLATE_KEYS.CRO_ESCALATION,
    channels: ALL,
    text: 'Action needed for {{student_name}}: {{escalation_reason}}. Please contact the family. Details are in the admin panel under Needs attention.',
    emailSubject: 'Action needed: {{student_name}}',
  },
  {
    key: TEMPLATE_KEYS.STUDY_LOG_NUDGE_STUDENT,
    channels: PHONE_ONLY,
    text: "Hi {{student_name}}, don't forget to log today's study in the Alcovia app!",
    emailSubject: "Log today's study",
  },
  {
    key: TEMPLATE_KEYS.STUDY_LOG_NUDGE_PARENT,
    channels: ALL,
    text: "Hi {{parent_name}}, {{student_name}} hasn't logged any study in the Alcovia app for {{missed_days}} days. A gentle reminder from you may help!",
    emailSubject: "{{student_name}} hasn't logged study for {{missed_days}} days",
  },
];

/** WhatsApp templates use numbered slots: turn {{name}} into {{1}}, {{2}}… and remember the mapping. */
function toWhatsappTemplate(text: string): { previewText: string; mapping: Record<string, string> } {
  const mapping: Record<string, string> = {};
  let slot = 0;
  const previewText = text.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    slot += 1;
    mapping[String(slot)] = name;
    return `{{${slot}}}`;
  });
  return { previewText, mapping };
}

export async function seed(transaction: Transaction): Promise<string> {
  let created = 0;
  for (const definition of templates) {
    for (const channel of definition.channels) {
      const [template, isNew] = await NotificationTemplate.findOrCreate({
        where: { template_key: definition.key, channel },
        defaults: { template_key: definition.key, channel, updated_by_staff_id: null },
        transaction,
      });
      if (!isNew) continue;
      created += 1;

      if (channel === CHANNELS.SMS) {
        await NotificationTemplateSmsDetail.create(
          {
            notification_template_id: template.id,
            sender_id: 'ALCOVA',
            dlt_template_id: `DLT-${definition.key}`,
            message_text: definition.text,
          },
          { transaction }
        );
      } else if (channel === CHANNELS.WHATSAPP) {
        const { previewText, mapping } = toWhatsappTemplate(definition.text);
        await NotificationTemplateWhatsappDetail.create(
          {
            notification_template_id: template.id,
            whatsapp_template_name: definition.key.toLowerCase(),
            template_language: 'en',
            variable_mapping: mapping,
            preview_text: previewText,
          },
          { transaction }
        );
      } else {
        await NotificationTemplateEmailDetail.create(
          {
            notification_template_id: template.id,
            from_address: 'onboarding@alcovia.com',
            subject: definition.emailSubject,
            html_body: `<p>${definition.text}</p><p>— Team Alcovia</p>`,
            text_body: `${definition.text}\n\n— Team Alcovia`,
          },
          { transaction }
        );
      }
    }
  }
  return `notification_templates: ${created} created`;
}
