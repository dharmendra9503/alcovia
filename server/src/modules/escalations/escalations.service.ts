import type { Transaction } from 'sequelize';

import type { EscalationItem } from '@alcovia/shared/api-types.ts';
import {
  ESCALATION_REASON_LABELS,
  JOB_TYPES,
  RECIPIENT_TYPES,
  TEMPLATE_KEYS,
  type EscalationReason,
} from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import type { CroEscalationModel } from '#models/CroEscalation.ts';
import { cancelPendingStageReminders, scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import {
  findOpenEscalation,
  insertEscalation,
  listEscalationsForStudent,
  lockStudentForEscalation,
  resolveOpenEscalations,
} from './escalations.repository.ts';

/**
 * Hands a student to their CRO: a task in the admin panel right away, and a
 * CRO alert message (sent in allowed hours like every message — A61).
 *
 * At most one OPEN escalation per student and reason (A40): the student row is
 * locked so two jobs cannot both create one.
 */
export async function openEscalation(
  values: { studentId: number; reason: EscalationReason; context: Record<string, unknown> },
  outerTransaction?: Transaction
): Promise<{ escalation: CroEscalationModel; created: boolean }> {
  const run = async (t: Transaction) => {
    const student = await lockStudentForEscalation(values.studentId, t);
    if (!student) throw new Error(`Student ${values.studentId} not found`);

    const existing = await findOpenEscalation(student.id, values.reason, t);
    if (existing) return { escalation: existing, created: false };

    const escalation = await insertEscalation(
      {
        studentId: student.id,
        assignedCroId: student.assigned_cro_id,
        stage: student.current_stage,
        reason: values.reason,
        context: values.context,
      },
      t
    );
    await scheduleJobs(
      [
        {
          jobType: JOB_TYPES.SEND_NOTIFICATION,
          dedupeKey: `${JOB_TYPES.SEND_NOTIFICATION}:${TEMPLATE_KEYS.CRO_ESCALATION}:escalation:${escalation.id}`,
          runAt: clock.now(),
          studentId: student.id,
          expectedStudentStage: null,
          payload: {
            templateKey: TEMPLATE_KEYS.CRO_ESCALATION,
            recipientType: RECIPIENT_TYPES.CRO,
            variables: { escalation_reason: ESCALATION_REASON_LABELS[values.reason] },
          },
        },
      ],
      t
    );
    // A74: once a person has taken over, automatic reminders for this stage stop.
    const cancelled = await cancelPendingStageReminders(student.id, t);
    if (cancelled > 0) logger.info('escalation.reminders_stopped', { studentId: student.id, cancelled });
    logger.warn('escalation.opened', { escalationId: escalation.id, studentId: student.id, reason: values.reason });
    return { escalation, created: true };
  };
  return outerTransaction ? run(outerTransaction) : sequelize.transaction(run);
}

export async function getStudentEscalations(studentId: number): Promise<EscalationItem[]> {
  const rows = await listEscalationsForStudent(studentId);
  return rows.map(row => {
    const cro = (row as unknown as { assignedCro: { name: string } | null }).assignedCro;
    return {
      id: row.id,
      reason: row.escalation_reason,
      reasonLabel: ESCALATION_REASON_LABELS[row.escalation_reason],
      status: row.status,
      stageAtEscalation: row.stage_at_escalation,
      assignedCroName: cro?.name ?? null,
      createdAt: row.created_at.toISOString(),
      resolvedAt: row.resolved_at ? row.resolved_at.toISOString() : null,
    };
  });
}

/**
 * A student left a stage, so "stuck in that stage" is no longer true: close
 * that stage's open escalation automatically (e.g. the parent finally filled
 * the form after the CRO was alerted). Called by moveStudentToStage().
 */
export async function resolveEscalationsForLeftStage(
  values: { studentId: number; reason: EscalationReason | undefined; toStageLabel: string },
  transaction: Transaction
): Promise<void> {
  if (!values.reason) return;
  const count = await resolveOpenEscalations(
    {
      studentId: values.studentId,
      reason: values.reason,
      note: `Resolved automatically: the student moved on to ${values.toStageLabel}`,
      resolvedAt: clock.now(),
    },
    transaction
  );
  if (count > 0) logger.info('escalation.auto_resolved', { studentId: values.studentId, reason: values.reason });
}
