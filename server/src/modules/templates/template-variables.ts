import type { Transaction } from 'sequelize';

import { STAGE_LABELS } from '@alcovia/shared/stages.ts';

import type { StudentModel } from '#models/Student.ts';
import { Parent } from '#models/index.ts';
import { getOrCreateActiveFormLink } from '#modules/parent-form/parent-form.service.ts';

import type { TemplateVariables } from './template-renderer.ts';

/**
 * The values a template can use. Links are only built when the text needs
 * them ({{form_link}}), so sending a CRO alert never creates a form link.
 */
export async function buildTemplateVariables(values: {
  student: StudentModel;
  recipientName: string;
  needed: string[];
  extra?: TemplateVariables;
  transaction: Transaction;
}): Promise<TemplateVariables> {
  const { student, recipientName, needed, extra = {}, transaction } = values;
  const parent = await Parent.findByPk(student.parent_id, { transaction });

  const variables: TemplateVariables = {
    student_name: student.name,
    parent_name: parent?.name ?? '',
    recipient_name: recipientName,
    stage_label: STAGE_LABELS[student.current_stage],
    ...extra,
  };
  if (needed.includes('form_link')) {
    variables.form_link = (await getOrCreateActiveFormLink(student.id, transaction)).url;
  }
  // {{app_link}} arrives with the app download link in Phase 4.
  return variables;
}
