import type { Transaction } from 'sequelize';

import {
  CHANNELS,
  EMAIL_STATUSES,
  PHONE_STATUSES,
  RECIPIENT_TYPES,
  type Channel,
  type RecipientType,
} from '@alcovia/shared/statuses.ts';

import { Parent, StaffUser } from '#models/index.ts';
import type { StudentModel } from '#models/Student.ts';

/** Who a message goes to and which of their addresses still work. */
export interface Recipient {
  type: RecipientType;
  name: string;
  phone: string | null;
  email: string | null;
  /** Set for parents, whose phone / email status we track. */
  parentId: number | null;
  /** True when a phone or email exists but failed for good earlier — they need a human. */
  hasBlockedContact: boolean;
}

export async function resolveRecipient(
  student: StudentModel,
  recipientType: RecipientType,
  transaction?: Transaction
): Promise<Recipient | null> {
  if (recipientType === RECIPIENT_TYPES.PARENT) {
    const parent = await Parent.findByPk(student.parent_id, { transaction });
    if (!parent) return null;
    return {
      type: recipientType,
      name: parent.name,
      // A number or address that failed for good is not used again (A22).
      phone: parent.phone_status === PHONE_STATUSES.INVALID ? null : parent.phone,
      email: parent.email_status === EMAIL_STATUSES.BOUNCED ? null : parent.email,
      parentId: parent.id,
      hasBlockedContact:
        parent.phone_status === PHONE_STATUSES.INVALID || parent.email_status === EMAIL_STATUSES.BOUNCED,
    };
  }
  if (recipientType === RECIPIENT_TYPES.STUDENT) {
    // Students give a mobile number in the parent form; no student email (A17).
    return {
      type: recipientType,
      name: student.name,
      phone: student.phone,
      email: null,
      parentId: null,
      hasBlockedContact: false,
    };
  }
  if (!student.assigned_cro_id) return null;
  const cro = await StaffUser.findByPk(student.assigned_cro_id, { transaction });
  if (!cro || !cro.is_active) return null;
  return {
    type: recipientType,
    name: cro.name,
    phone: cro.phone,
    email: cro.email,
    parentId: null,
    hasBlockedContact: false,
  };
}

/** The address to use on a channel, or null if this person can't be reached there. */
export function addressFor(recipient: Recipient, channel: Channel): string | null {
  return channel === CHANNELS.EMAIL ? recipient.email : recipient.phone;
}
