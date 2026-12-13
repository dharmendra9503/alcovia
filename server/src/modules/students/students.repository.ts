import { QueryTypes, type Transaction } from 'sequelize';

import { STAGES, WAITING_STAGES, type Stage } from '@alcovia/shared/stages.ts';
import { STAFF_ROLES } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import { likeContains } from '#database/sql.ts';
import {
  EnrollmentEvent,
  EnrollmentSource,
  Parent,
  ScheduledJob,
  StaffUser,
  Student,
  StudentStageHistory,
} from '#models/index.ts';

/** Database access for students and parents. Business rules live in students.service.ts. */

// ── Parents ──────────────────────────────────────────────────────────────────

export function findParentByPhone(phone: string, transaction: Transaction) {
  return Parent.findOne({ where: { phone }, order: [['id', 'ASC']], transaction });
}

export function insertParent(values: { name: string; phone: string; email: string | null }, transaction: Transaction) {
  return Parent.create(values, { transaction });
}

export async function setParentEmail(parentId: number, email: string, transaction: Transaction) {
  await Parent.update({ email }, { where: { id: parentId }, transaction });
}

// ── Students ─────────────────────────────────────────────────────────────────

export function insertStudent(
  values: { parentId: number; assignedCroId: number | null; name: string; stage: Stage; stageEnteredAt: Date },
  transaction: Transaction
) {
  return Student.create(
    {
      parent_id: values.parentId,
      assigned_cro_id: values.assignedCroId,
      name: values.name,
      phone: null,
      current_stage: values.stage,
      current_stage_entered_at: values.stageEnteredAt,
    },
    { transaction }
  );
}

/** SELECT … FOR UPDATE: other moves of this student wait until our transaction ends. */
export function lockStudent(studentId: number, transaction: Transaction) {
  return Student.findByPk(studentId, { lock: transaction.LOCK.UPDATE, transaction });
}

export async function updateStudentStage(studentId: number, stage: Stage, enteredAt: Date, transaction: Transaction) {
  await Student.update(
    { current_stage: stage, current_stage_entered_at: enteredAt },
    { where: { id: studentId }, transaction }
  );
}

export async function insertStageHistory(
  values: { studentId: number; fromStage: Stage | null; toStage: Stage; reason: string; staffId: number | null },
  transaction: Transaction
) {
  await StudentStageHistory.create(
    {
      student_id: values.studentId,
      from_stage: values.fromStage,
      to_stage: values.toStage,
      change_reason: values.reason,
      changed_by_staff_id: values.staffId,
    },
    { transaction }
  );
}

/** An onboarding (not active, not closed) student of this parent with this name, if any. */
export function findOnboardingStudentByParentAndName(parentId: number, name: string, transaction: Transaction) {
  return Student.findOne({
    where: { parent_id: parentId, name, current_stage: [...WAITING_STAGES] },
    transaction,
  });
}

/**
 * A8: the active CRO with the fewest students still onboarding.
 * Ties go to the CRO who joined first (lowest id), so the result is predictable.
 */
export async function findCroWithFewestOnboardingStudents(transaction: Transaction): Promise<number | null> {
  const rows = await sequelize.query<{ id: number }>(
    `SELECT staff.id
       FROM staff_users AS staff
       LEFT JOIN students AS student
              ON student.assigned_cro_id = staff.id
             AND student.current_stage IN (:onboardingStages)
      WHERE staff.role = :croRole
        AND staff.is_active = 1
      GROUP BY staff.id
      ORDER BY COUNT(student.id) ASC, staff.id ASC
      LIMIT 1`,
    {
      replacements: { onboardingStages: [...WAITING_STAGES], croRole: STAFF_ROLES.CRO },
      type: QueryTypes.SELECT,
      transaction,
    }
  );
  return rows[0]?.id ?? null;
}

// ── Admin views ──────────────────────────────────────────────────────────────

export interface StudentListRow {
  id: number;
  name: string;
  current_stage: Stage;
  current_stage_entered_at: Date;
  is_automation_paused: number;
  created_at: Date;
  parent_name: string;
  parent_phone: string | null;
  student_phone: string | null;
  assigned_cro_id: number | null;
  cro_name: string | null;
  has_open_escalation: number;
  enrolled_via: string | null;
}

export interface StudentListFilter {
  q?: string;
  stage?: Stage;
  /** a CRO's id, or 'none' = unassigned */
  croId?: number | 'none';
  sourceCode?: string;
  flag?: 'escalated' | 'paused';
  limit: number;
}

/**
 * Students for the admin list, newest first, narrowed by any mix of filters.
 * The WHERE is built only from fixed condition strings; every value goes in
 * as a replacement (golden rule 8).
 */
export function listStudents(filter: StudentListFilter) {
  const conditions: string[] = [];
  const replacements: Record<string, unknown> = { limit: filter.limit, escalationOpen: 'OPEN' };

  if (filter.stage) {
    conditions.push('student.current_stage = :stage');
    replacements.stage = filter.stage;
  }
  if (filter.q) {
    conditions.push(`(student.name LIKE :q OR parent.name LIKE :q OR student.phone LIKE :q OR parent.phone LIKE :q
                      OR parent.email LIKE :q)`);
    replacements.q = likeContains(filter.q);
  }
  if (filter.croId === 'none') conditions.push('student.assigned_cro_id IS NULL');
  else if (filter.croId) {
    conditions.push('student.assigned_cro_id = :croId');
    replacements.croId = filter.croId;
  }
  if (filter.sourceCode) {
    conditions.push(`EXISTS (SELECT 1 FROM enrollment_events AS event
                               JOIN enrollment_sources AS source ON source.id = event.enrollment_source_id
                              WHERE event.student_id = student.id AND source.code = :sourceCode)`);
    replacements.sourceCode = filter.sourceCode;
  }
  if (filter.flag === 'paused') conditions.push('student.is_automation_paused = 1');
  if (filter.flag === 'escalated') {
    conditions.push(`EXISTS (SELECT 1 FROM cro_escalations AS open_escalation
                              WHERE open_escalation.student_id = student.id AND open_escalation.status = :escalationOpen)`);
  }

  return sequelize.query<StudentListRow>(
    `SELECT student.id, student.name, student.current_stage, student.current_stage_entered_at,
            student.is_automation_paused, student.created_at, student.phone AS student_phone,
            parent.name AS parent_name, parent.phone AS parent_phone,
            student.assigned_cro_id, cro.name AS cro_name,
            EXISTS (SELECT 1 FROM cro_escalations AS escalation
                     WHERE escalation.student_id = student.id AND escalation.status = :escalationOpen) AS has_open_escalation,
            (SELECT source.display_name
               FROM enrollment_events AS event
               JOIN enrollment_sources AS source ON source.id = event.enrollment_source_id
              WHERE event.student_id = student.id
              ORDER BY event.id ASC
              LIMIT 1) AS enrolled_via
       FROM students AS student
       JOIN parents AS parent ON parent.id = student.parent_id
       LEFT JOIN staff_users AS cro ON cro.id = student.assigned_cro_id
      ${conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY student.id DESC
      LIMIT :limit`,
    { replacements, type: QueryTypes.SELECT }
  );
}

export function findStudentForDetail(studentId: number) {
  return Student.findByPk(studentId, {
    include: [
      { model: Parent, as: 'parent' },
      { model: StaffUser, as: 'assignedCro', attributes: ['id', 'name', 'email'] },
      {
        model: StudentStageHistory,
        as: 'stageHistory',
        include: [{ model: StaffUser, as: 'changedBy', attributes: ['id', 'name'] }],
      },
      {
        model: EnrollmentEvent,
        as: 'enrollmentEvents',
        include: [
          { model: EnrollmentSource, as: 'source', attributes: ['id', 'code', 'display_name'] },
          { model: StaffUser, as: 'grantedBy', attributes: ['id', 'name'] },
        ],
      },
      { model: ScheduledJob, as: 'scheduledJobs' },
    ],
    order: [
      [{ model: StudentStageHistory, as: 'stageHistory' }, 'id', 'ASC'],
      [{ model: EnrollmentEvent, as: 'enrollmentEvents' }, 'id', 'ASC'],
      // Newest first: the latest (and upcoming) jobs on top; same time → the one created last on top.
      [{ model: ScheduledJob, as: 'scheduledJobs' }, 'run_at', 'DESC'],
      [{ model: ScheduledJob, as: 'scheduledJobs' }, 'id', 'DESC'],
    ],
  });
}

export const FIRST_STAGE: Stage = STAGES.PARENT_FORM_PENDING;
