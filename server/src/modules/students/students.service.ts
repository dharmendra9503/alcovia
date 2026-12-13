import type { Transaction } from 'sequelize';

import type { StudentDetail, StudentListItem } from '@alcovia/shared/api-types.ts';
import { describeJob } from '@alcovia/shared/plain-words.ts';
import { canMove, isStage, STAGE_LABELS, STAGES, type Stage } from '@alcovia/shared/stages.ts';
import { RECIPIENT_TYPES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { badRequest, conflict, notFound } from '#core/errors.ts';
import { getQuietHoursFor, nextAllowedTime } from '#core/quiet-hours.ts';
import sequelize from '#database/index.ts';
import { StaffUser } from '#models/index.ts';
import type { StudentModel } from '#models/Student.ts';
import { getStudentEscalations, resolveEscalationsForLeftStage } from '#modules/escalations/escalations.service.ts';
import { ESCALATION_REASON_FOR_STAGE } from '#modules/scheduler/reminder-plan.ts';
import { getNotifications } from '#modules/notifications/notifications.service.ts';
import {
  createFormLink,
  describeFormSubmission,
  describeLatestFormLink,
} from '#modules/parent-form/parent-form.service.ts';
import { getStudentEngagement } from '#modules/engagement/engagement.service.ts';
import { getStudentOnboardingAnswers } from '#modules/onboarding-questions/onboarding.service.ts';
import { getReminderPolicy } from '#modules/scheduler/reminder-policy.ts';
import { cancelPendingJobsForStage, scheduleJobs } from '#modules/scheduler/scheduler.repository.ts';

import { buildStageEntryJobs } from './stage-entry-jobs.ts';
import {
  FIRST_STAGE,
  findCroWithFewestOnboardingStudents,
  findStudentForDetail,
  insertStageHistory,
  insertStudent,
  listStudents,
  lockStudent,
  type StudentListFilter,
  updateStudentStage,
} from './students.repository.ts';

/**
 * Student stages. `students.current_stage` is written in exactly two places, both here:
 *   - startOnboarding(): a new student enters the first stage
 *   - moveStudentToStage(): every later move
 * Both write stage history and swap the stage's jobs in the same transaction (golden rule 5).
 */

export interface MoveStudentParams {
  studentId: number;
  /** The stage the caller believes the student is in. If it changed meanwhile, the move is refused. */
  expectedFromStage: Stage;
  toStage: Stage;
  reason: string;
  /** Staff member who made the move; null = the system. */
  staffId?: number | null;
}

/**
 * The ONLY way to move a student between stages.
 * 1. lock the student row (SELECT … FOR UPDATE) so two moves cannot interleave
 * 2. check the student is still in `expectedFromStage` and the move is allowed
 * 3. update the stage, write history, cancel the old stage's waiting jobs,
 *    run the new stage's entry work — all in one transaction.
 *
 * Pass a transaction to make the move part of a bigger change (e.g. form submit).
 */
export async function moveStudentToStage(params: MoveStudentParams, transaction?: Transaction): Promise<void> {
  if (transaction) return moveInTransaction(params, transaction);
  return sequelize.transaction(t => moveInTransaction(params, t));
}

async function moveInTransaction(params: MoveStudentParams, t: Transaction): Promise<void> {
  const { studentId, expectedFromStage, toStage, reason, staffId = null } = params;

  const student = await lockStudent(studentId, t);
  if (!student) throw notFound('Student not found');
  if (student.current_stage !== expectedFromStage) {
    throw conflict(`Student is in ${student.current_stage}, not ${expectedFromStage}. Nothing was changed.`, {
      currentStage: student.current_stage,
    });
  }
  if (!canMove(expectedFromStage, toStage)) {
    throw badRequest(`A student cannot move from ${expectedFromStage} to ${toStage}.`);
  }

  const now = clock.now();
  await updateStudentStage(studentId, toStage, now, t);
  await insertStageHistory({ studentId, fromStage: expectedFromStage, toStage, reason, staffId }, t);
  await cancelPendingJobsForStage(studentId, expectedFromStage, t);
  await resolveEscalationsForLeftStage(
    { studentId, reason: ESCALATION_REASON_FOR_STAGE[expectedFromStage], toStageLabel: STAGE_LABELS[toStage] },
    t
  );
  await runStageEntry(studentId, toStage, now, t);
}

/** Everything that happens when a student arrives in a stage: side effects, then the stage's jobs. */
async function runStageEntry(studentId: number, stage: Stage, now: Date, t: Transaction): Promise<void> {
  if (stage === STAGES.PARENT_FORM_PENDING) await createFormLink(studentId, t);

  const croWindow = await getQuietHoursFor({ recipientType: RECIPIENT_TYPES.CRO });
  const policy = await getReminderPolicy(stage);
  const jobs = buildStageEntryJobs(stage, {
    studentId,
    now,
    croAllowedAt: nextAllowedTime(now, croWindow),
    reminderIntervalHours: policy?.interval_hours ?? null,
  });
  await scheduleJobs(jobs, t);
}

/**
 * Creates the student in the first stage and starts onboarding: CRO assigned
 * (A8), history row "enrolled", form link created, first jobs scheduled.
 * Must run inside the enrollment transaction.
 */
export async function startOnboarding(
  values: { parentId: number; studentName: string; reason: string; staffId: number | null },
  t: Transaction
): Promise<StudentModel> {
  const now = clock.now();
  const assignedCroId = await findCroWithFewestOnboardingStudents(t);
  const student = await insertStudent(
    { parentId: values.parentId, assignedCroId, name: values.studentName, stage: FIRST_STAGE, stageEnteredAt: now },
    t
  );
  await insertStageHistory(
    { studentId: student.id, fromStage: null, toStage: FIRST_STAGE, reason: values.reason, staffId: values.staffId },
    t
  );
  await runStageEntry(student.id, FIRST_STAGE, now, t);
  return student;
}

// ── Admin views ──────────────────────────────────────────────────────────────

const iso = (value: Date | string) => new Date(value).toISOString();

export async function getStudentList(filter: Omit<StudentListFilter, 'limit'>): Promise<StudentListItem[]> {
  const rows = await listStudents({ ...filter, limit: 300 });
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    currentStage: row.current_stage,
    currentStageEnteredAt: iso(row.current_stage_entered_at),
    isAutomationPaused: Boolean(row.is_automation_paused),
    parentName: row.parent_name,
    parentPhone: row.parent_phone,
    studentPhone: row.student_phone,
    assignedCroId: row.assigned_cro_id,
    assignedCroName: row.cro_name,
    hasOpenEscalation: Boolean(row.has_open_escalation),
    enrolledVia: row.enrolled_via,
    createdAt: iso(row.created_at),
  }));
}

export async function getStudentDetail(studentId: number): Promise<StudentDetail> {
  const student = await findStudentForDetail(studentId);
  if (!student) throw notFound('Student not found');
  // Included associations are not on the model type; read them through this narrow shape.
  const loaded = student as unknown as StudentModel & {
    parent: { id: number; name: string; phone: string | null; email: string | null };
    assignedCro: { id: number; name: string; email: string } | null;
    stageHistory: Array<{
      id: number;
      from_stage: string | null;
      to_stage: string;
      change_reason: string;
      created_at: Date;
      changedBy: { name: string } | null;
    }>;
    enrollmentEvents: Array<{
      id: number;
      source_reference_id: string;
      processing_status: string;
      processing_error: string | null;
      created_at: Date;
      source: { display_name: string };
      grantedBy: { name: string } | null;
    }>;
    scheduledJobs: Array<{
      id: number;
      job_type: string;
      status: string;
      run_at: Date;
      expected_student_stage: string | null;
      dedupe_key: string;
      job_payload: Record<string, unknown> | null;
      last_error: string | null;
    }>;
  };

  return {
    id: loaded.id,
    name: loaded.name,
    phone: loaded.phone,
    currentStage: loaded.current_stage,
    currentStageEnteredAt: iso(loaded.current_stage_entered_at),
    isAutomationPaused: loaded.is_automation_paused,
    createdAt: iso(loaded.created_at),
    app: {
      downloadedAt: loaded.app_downloaded_at ? iso(loaded.app_downloaded_at) : null,
      firstLoginAt: loaded.first_login_at ? iso(loaded.first_login_at) : null,
      lastActiveAt: loaded.last_active_at ? iso(loaded.last_active_at) : null,
    },
    parent: {
      id: loaded.parent.id,
      name: loaded.parent.name,
      phone: loaded.parent.phone,
      email: loaded.parent.email,
    },
    assignedCro: loaded.assignedCro
      ? { id: loaded.assignedCro.id, name: loaded.assignedCro.name, email: loaded.assignedCro.email }
      : null,
    parentFormLink: await describeLatestFormLink(loaded.id),
    parentForm: await describeFormSubmission(loaded.id),
    onboarding: await getStudentOnboardingAnswers(loaded),
    engagement: await getStudentEngagement(loaded),
    notifications: await getNotifications({ studentId: loaded.id, limit: 200 }),
    escalations: await getStudentEscalations(loaded.id),
    stageHistory: loaded.stageHistory.map(entry => ({
      id: entry.id,
      fromStage: entry.from_stage,
      toStage: entry.to_stage,
      reason: entry.change_reason,
      changedBy: entry.changedBy?.name ?? null,
      createdAt: iso(entry.created_at),
    })),
    scheduledJobs: (await maxRemindersByStage(loaded.scheduledJobs)).map(({ job, maxReminders }) => ({
      id: job.id,
      jobType: job.job_type,
      description: describeJob(job.job_type, job.job_payload, { maxReminders }),
      status: job.status,
      runAt: iso(job.run_at),
      expectedStudentStage: job.expected_student_stage,
      dedupeKey: job.dedupe_key,
      payload: job.job_payload,
      lastNote: job.last_error,
    })),
    enrollmentEvents: loaded.enrollmentEvents.map(event => ({
      id: event.id,
      source: event.source.display_name,
      sourceReferenceId: event.source_reference_id,
      processingStatus: event.processing_status,
      processingError: event.processing_error,
      grantedBy: event.grantedBy?.name ?? null,
      createdAt: iso(event.created_at),
    })),
  };
}

/** Reminder jobs need their stage's policy to say "reminder 2 of 3" (read once per stage). */
async function maxRemindersByStage<T extends { job_payload: Record<string, unknown> | null }>(
  jobs: T[]
): Promise<Array<{ job: T; maxReminders?: number }>> {
  const cache = new Map<Stage, number | undefined>();
  const result: Array<{ job: T; maxReminders?: number }> = [];
  for (const job of jobs) {
    const stage = job.job_payload?.stage;
    if (!isStage(stage)) {
      result.push({ job });
      continue;
    }
    if (!cache.has(stage)) cache.set(stage, (await getReminderPolicy(stage))?.max_reminders);
    result.push({ job, maxReminders: cache.get(stage) });
  }
  return result;
}

export async function listActiveStaff() {
  const staff = await StaffUser.findAll({ where: { is_active: true }, order: [['name', 'ASC']] });
  return staff.map(person => ({ id: person.id, name: person.name, role: person.role }));
}
