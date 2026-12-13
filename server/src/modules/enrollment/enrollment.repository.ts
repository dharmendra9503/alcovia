import type { Transaction } from 'sequelize';

import type { AuditActionType, EnrollmentProcessingStatus } from '@alcovia/shared/statuses.ts';

import { EnrollmentEvent, EnrollmentSource, StaffAuditLog } from '#models/index.ts';

/** Database access for enrollment events. */

export function findActiveSourceByCode(code: string, transaction?: Transaction) {
  return EnrollmentSource.findOne({ where: { code, is_active: true }, transaction });
}

export function insertEnrollmentEvent(
  values: {
    sourceId: number;
    sourceReferenceId: string;
    rawPayload: Record<string, unknown>;
    grantedByStaffId: number | null;
    status: EnrollmentProcessingStatus;
    error?: string | null;
  },
  transaction?: Transaction
) {
  return EnrollmentEvent.create(
    {
      enrollment_source_id: values.sourceId,
      source_reference_id: values.sourceReferenceId,
      raw_payload: values.rawPayload,
      granted_by_staff_id: values.grantedByStaffId,
      processing_status: values.status,
      processing_error: values.error ?? null,
    },
    { transaction }
  );
}

export async function finishEnrollmentEvent(
  eventId: number,
  values: { status: EnrollmentProcessingStatus; studentId: number | null; processedAt: Date; error?: string | null },
  transaction: Transaction
) {
  await EnrollmentEvent.update(
    {
      processing_status: values.status,
      student_id: values.studentId,
      processed_at: values.processedAt,
      processing_error: values.error ?? null,
    },
    { where: { id: eventId }, transaction }
  );
}

export function findEnrollmentEvent(sourceId: number, sourceReferenceId: string) {
  return EnrollmentEvent.findOne({
    where: { enrollment_source_id: sourceId, source_reference_id: sourceReferenceId },
  });
}

export async function insertAuditLog(
  values: {
    staffId: number;
    studentId: number | null;
    actionType: AuditActionType;
    details: Record<string, unknown>;
  },
  transaction: Transaction
) {
  await StaffAuditLog.create(
    {
      performed_by_staff_id: values.staffId,
      student_id: values.studentId,
      action_type: values.actionType,
      action_details: values.details,
    },
    { transaction }
  );
}
