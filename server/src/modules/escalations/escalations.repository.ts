import type { Transaction } from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';
import { ESCALATION_STATUSES, type EscalationReason } from '@alcovia/shared/statuses.ts';

import { CroEscalation, StaffUser, Student } from '#models/index.ts';

export function lockStudentForEscalation(studentId: number, transaction: Transaction) {
  return Student.findByPk(studentId, { lock: transaction.LOCK.UPDATE, transaction });
}

export function findOpenEscalation(studentId: number, reason: EscalationReason, transaction: Transaction) {
  return CroEscalation.findOne({
    where: { student_id: studentId, escalation_reason: reason, status: ESCALATION_STATUSES.OPEN },
    transaction,
  });
}

export function insertEscalation(
  values: {
    studentId: number;
    assignedCroId: number | null;
    stage: Stage;
    reason: EscalationReason;
    context: Record<string, unknown>;
  },
  transaction: Transaction
) {
  return CroEscalation.create(
    {
      student_id: values.studentId,
      assigned_cro_id: values.assignedCroId,
      stage_at_escalation: values.stage,
      escalation_reason: values.reason,
      escalation_context: values.context,
    },
    { transaction }
  );
}

export function listEscalationsForStudent(studentId: number) {
  return CroEscalation.findAll({
    where: { student_id: studentId },
    include: [{ model: StaffUser, as: 'assignedCro', attributes: ['id', 'name'] }],
    order: [['id', 'DESC']],
  });
}

/** Closes OPEN escalations for one reason, with a note (resolved_by_staff_id stays NULL = the system). */
export async function resolveOpenEscalations(
  values: { studentId: number; reason: EscalationReason; note: string; resolvedAt: Date },
  transaction: Transaction
): Promise<number> {
  const [count] = await CroEscalation.update(
    { status: ESCALATION_STATUSES.RESOLVED, resolution_note: values.note, resolved_at: values.resolvedAt },
    {
      where: { student_id: values.studentId, escalation_reason: values.reason, status: ESCALATION_STATUSES.OPEN },
      transaction,
    }
  );
  return count;
}
