import type { Transaction } from 'sequelize';

import { ALLOWED_MOVES, STAGE_LABELS, STAGES, type Stage } from '@alcovia/shared/stages.ts';
import {
  AUDIT_ACTION_TYPES,
  DELIVERY_STATUSES,
  ESCALATION_STATUSES,
  JOB_STATUSES,
  JOB_TYPES,
  RECIPIENT_TYPES,
  STAFF_ROLES,
  TEMPLATE_KEYS,
  type AuditActionType,
  type RecipientType,
  type TemplateKey,
} from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { badRequest, conflict, notFound } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { CroEscalation, Notification, ScheduledJob, StaffAuditLog, StaffUser, Student } from '#models/index.ts';
import type { SendNotificationPayload } from '#modules/notifications/send-payload.ts';
import { scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';
import { lockStudent } from '#modules/students/students.repository.ts';
import { moveStudentToStage } from '#modules/students/students.service.ts';

/**
 * What staff can do to step in (brief: "pause/resume, resend"; A53).
 * Every action writes its change AND a staff_audit_log row in ONE transaction:
 * there is never a change without a record of who made it and why.
 */

async function audit(
  values: { staffId: number; studentId: number | null; action: AuditActionType; details: Record<string, unknown> },
  t: Transaction
) {
  await StaffAuditLog.create(
    {
      performed_by_staff_id: values.staffId,
      student_id: values.studentId,
      action_type: values.action,
      action_details: values.details,
    },
    { transaction: t }
  );
}

async function lockOrFail(studentId: number, t: Transaction) {
  const student = await lockStudent(studentId, t);
  if (!student) throw notFound('Student not found');
  return student;
}

// ── Pause / resume ───────────────────────────────────────────────────────────

/**
 * Pause: no automatic message goes to this student's family (the worker skips
 * their jobs). Nothing is cancelled — resume and the waiting jobs continue;
 * anything that came due meanwhile goes out on the next tick (within quiet hours).
 */
export async function setAutomationPaused(studentId: number, isPaused: boolean, staffId: number, reason: string) {
  return sequelize.transaction(async t => {
    const student = await lockOrFail(studentId, t);
    if (student.is_automation_paused === isPaused) {
      return { message: isPaused ? 'Already paused.' : 'Already running.' };
    }
    await Student.update({ is_automation_paused: isPaused }, { where: { id: studentId }, transaction: t });
    await audit(
      {
        staffId,
        studentId,
        action: isPaused ? AUDIT_ACTION_TYPES.PAUSE_AUTOMATION : AUDIT_ACTION_TYPES.RESUME_AUTOMATION,
        details: { reason },
      },
      t
    );
    return { message: isPaused ? 'Automation paused for this student.' : 'Automation resumed.' };
  });
}

// ── Resend ───────────────────────────────────────────────────────────────────

/** The message a stage is waiting on, and who gets it. */
const RESEND_PLAN: Partial<Record<Stage, { templateKey: TemplateKey; recipientType: RecipientType }>> = {
  [STAGES.PARENT_FORM_PENDING]: { templateKey: TEMPLATE_KEYS.PARENT_FORM_LINK, recipientType: RECIPIENT_TYPES.PARENT },
  [STAGES.APP_INSTALL_PENDING]: { templateKey: TEMPLATE_KEYS.APP_LINK, recipientType: RECIPIENT_TYPES.PARENT },
  [STAGES.IN_APP_ONBOARDING]: { templateKey: TEMPLATE_KEYS.ONBOARDING_NUDGE, recipientType: RECIPIENT_TYPES.STUDENT },
};

/**
 * Resend the current stage's message now — also after an escalation, when the
 * CRO has taken over (A74). It goes through the normal sender: quiet hours,
 * channel order, retries and fallback all still apply.
 */
export async function resendStageMessage(studentId: number, staffId: number) {
  return sequelize.transaction(async t => {
    const student = await lockOrFail(studentId, t);
    const plan = RESEND_PLAN[student.current_stage];
    if (!plan) throw badRequest(`There is no message to resend in ${STAGE_LABELS[student.current_stage]}.`);
    const now = clock.now();
    const key = `MANUAL_RESEND:student:${studentId}:${now.getTime()}`;
    const payload: SendNotificationPayload = {
      templateKey: plan.templateKey,
      recipientType: plan.recipientType,
      rootKey: key,
    };
    await scheduleJobs(
      [
        {
          jobType: JOB_TYPES.SEND_NOTIFICATION,
          dedupeKey: key,
          runAt: now,
          studentId,
          expectedStudentStage: student.current_stage,
          payload: payload as unknown as Record<string, unknown>,
        },
      ],
      t
    );
    await audit(
      {
        staffId,
        studentId,
        action: AUDIT_ACTION_TYPES.MANUAL_RESEND,
        details: { templateKey: plan.templateKey, jobKey: key },
      },
      t
    );
    return {
      message: `Resending the ${plan.templateKey.toLowerCase().replaceAll('_', ' ')} to the ${plan.recipientType.toLowerCase()}.`,
    };
  });
}

// ── Move forward / close ─────────────────────────────────────────────────────

/**
 * A53: one stage forward, with a written reason (e.g. "parent gave the form
 * details on the phone"). Same moveStudentToStage() as the automatic moves,
 * so history, jobs and escalations stay consistent.
 */
export async function moveStudentForward(studentId: number, staffId: number, reason: string) {
  return sequelize.transaction(async t => {
    const student = await lockOrFail(studentId, t);
    const next = ALLOWED_MOVES[student.current_stage].find(stage => stage !== STAGES.CLOSED);
    if (!next) throw badRequest(`${STAGE_LABELS[student.current_stage]} is the last stage.`);
    await moveStudentToStage(
      {
        studentId,
        expectedFromStage: student.current_stage,
        toStage: next,
        reason: `Moved by staff: ${reason}`,
        staffId,
      },
      t
    );
    if (next === STAGES.ACTIVE && !student.onboarding_completed_at) {
      await Student.update({ onboarding_completed_at: clock.now() }, { where: { id: studentId }, transaction: t });
    }
    await audit(
      {
        staffId,
        studentId,
        action: AUDIT_ACTION_TYPES.MANUAL_STAGE_MOVE,
        details: { from: student.current_stage, to: next, reason },
      },
      t
    );
    return { message: `Moved to ${STAGE_LABELS[next]}.` };
  });
}

/** Close: onboarding stops for good (refund, duplicate, not interested). Open escalations are closed with it. */
export async function closeStudent(studentId: number, staffId: number, reason: string) {
  return sequelize.transaction(async t => {
    const student = await lockOrFail(studentId, t);
    if (student.current_stage === STAGES.CLOSED) return { message: 'Already closed.' };
    await moveStudentToStage(
      {
        studentId,
        expectedFromStage: student.current_stage,
        toStage: STAGES.CLOSED,
        reason: `Closed by staff: ${reason}`,
        staffId,
      },
      t
    );
    // Nothing more is sent to a closed student — not even CRO alerts already queued.
    await ScheduledJob.update(
      { status: JOB_STATUSES.CANCELLED, last_error: 'Student closed' },
      { where: { student_id: studentId, status: JOB_STATUSES.PENDING }, transaction: t }
    );
    await CroEscalation.update(
      {
        status: ESCALATION_STATUSES.RESOLVED,
        resolved_by_staff_id: staffId,
        resolved_at: clock.now(),
        resolution_note: `Student closed: ${reason}`,
      },
      { where: { student_id: studentId, status: ESCALATION_STATUSES.OPEN }, transaction: t }
    );
    await audit(
      {
        staffId,
        studentId,
        action: AUDIT_ACTION_TYPES.CLOSE_STUDENT,
        details: { from: student.current_stage, reason },
      },
      t
    );
    return { message: 'Student closed. No more messages will be sent.' };
  });
}

// ── Reassign CRO ─────────────────────────────────────────────────────────────

/** Hand the student (and their open escalations) to another CRO. */
export async function reassignCro(studentId: number, staffId: number, croId: number) {
  return sequelize.transaction(async t => {
    const student = await lockOrFail(studentId, t);
    const cro = await StaffUser.findOne({
      where: { id: croId, role: STAFF_ROLES.CRO, is_active: true },
      transaction: t,
    });
    if (!cro) throw badRequest('Choose an active CRO.');
    if (student.assigned_cro_id === croId) return { message: `Already assigned to ${cro.name}.` };
    const previousCro = student.assigned_cro_id
      ? await StaffUser.findByPk(student.assigned_cro_id, { transaction: t })
      : null;
    await Student.update({ assigned_cro_id: croId }, { where: { id: studentId }, transaction: t });
    await CroEscalation.update(
      { assigned_cro_id: croId },
      { where: { student_id: studentId, status: ESCALATION_STATUSES.OPEN }, transaction: t }
    );
    await audit(
      {
        staffId,
        studentId,
        action: AUDIT_ACTION_TYPES.REASSIGN_CRO,
        details: {
          fromCroId: student.assigned_cro_id,
          fromCroName: previousCro?.name ?? null,
          toCroId: croId,
          toCroName: cro.name,
        },
      },
      t
    );
    return { message: `Assigned to ${cro.name}.` };
  });
}

// ── Escalations, failed jobs, unconfirmed messages ───────────────────────────

/** Close an escalation with a note on how it was handled (A53). */
export async function resolveEscalation(escalationId: number, staffId: number, note: string) {
  return sequelize.transaction(async t => {
    const escalation = await CroEscalation.findByPk(escalationId, { lock: t.LOCK.UPDATE, transaction: t });
    if (!escalation) throw notFound('Escalation not found');
    if (escalation.status !== ESCALATION_STATUSES.OPEN) return { message: 'Already resolved.' };
    await escalation.update(
      {
        status: ESCALATION_STATUSES.RESOLVED,
        resolved_by_staff_id: staffId,
        resolved_at: clock.now(),
        resolution_note: note,
      },
      { transaction: t }
    );
    await audit(
      {
        staffId,
        studentId: escalation.student_id,
        action: AUDIT_ACTION_TYPES.RESOLVE_ESCALATION,
        details: { escalationId, reason: escalation.escalation_reason, note },
      },
      t
    );
    return { message: 'Escalation resolved.' };
  });
}

/** Run a FAILED job again (after the cause is fixed), with fresh attempts. */
export async function retryFailedJob(jobId: number, staffId: number) {
  return sequelize.transaction(async t => {
    const job = await ScheduledJob.findByPk(jobId, { lock: t.LOCK.UPDATE, transaction: t });
    if (!job) throw notFound('Job not found');
    if (job.status !== JOB_STATUSES.FAILED) throw conflict('Only a failed job can be retried.');
    await job.update(
      {
        status: JOB_STATUSES.PENDING,
        run_at: clock.now(),
        attempt_count: 0,
        last_error: 'Retried by a staff member.',
      },
      { transaction: t }
    );
    await audit(
      {
        staffId,
        studentId: job.student_id,
        action: AUDIT_ACTION_TYPES.RETRY_JOB,
        details: { jobId, jobType: job.job_type },
      },
      t
    );
    return { message: 'The job will run again in a moment.' };
  });
}

/**
 * A66: an UNCONFIRMED message is never resent automatically — a person checks
 * (e.g. the provider's dashboard) and records the answer. "Not delivered"
 * marks it FAILED; the CRO can then resend from the student page.
 */
export async function confirmUnconfirmedMessage(notificationId: number, staffId: number, wasDelivered: boolean) {
  return sequelize.transaction(async t => {
    const notification = await Notification.findByPk(notificationId, { lock: t.LOCK.UPDATE, transaction: t });
    if (!notification) throw notFound('Message not found');
    if (notification.delivery_status !== DELIVERY_STATUSES.UNCONFIRMED)
      throw conflict('This message is not unconfirmed.');
    await notification.update(
      wasDelivered
        ? { delivery_status: DELIVERY_STATUSES.DELIVERED, failure_reason: 'A staff member confirmed it was delivered.' }
        : {
            delivery_status: DELIVERY_STATUSES.FAILED,
            failure_reason: 'A staff member confirmed it was NOT delivered.',
          },
      { transaction: t }
    );
    await audit(
      {
        staffId,
        studentId: notification.student_id,
        action: AUDIT_ACTION_TYPES.CONFIRM_MESSAGE,
        details: { notificationId, wasDelivered },
      },
      t
    );
    logger.info('notification.confirmed_by_staff', { notificationId, wasDelivered });
    return {
      message: wasDelivered ? 'Marked as delivered.' : 'Marked as not delivered — resend from the student page.',
    };
  });
}
