import { QueryTypes } from 'sequelize';

import {
  DELIVERY_STATUSES,
  ENROLLMENT_PROCESSING_STATUSES,
  ESCALATION_STATUSES,
  JOB_STATUSES,
} from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';
import { sqlUtc } from '#database/sql.ts';

/** Read-only queries for the admin overview pages. Optional CRO filter on everything student-based. */

/** Status values from shared/src/statuses.ts, passed as replacements (never typed into SQL). */
const FIXED = {
  escalationOpen: ESCALATION_STATUSES.OPEN,
  jobFailed: JOB_STATUSES.FAILED,
  unconfirmed: DELIVERY_STATUSES.UNCONFIRMED,
  enrollmentFailed: ENROLLMENT_PROCESSING_STATUSES.FAILED,
};

const croCondition = (croId: number | undefined, column = 'student.assigned_cro_id') =>
  croId ? `AND ${column} = :croId` : '';

export function countStudentsByStage(values: { croId?: number; olderThan: Date }) {
  return sequelize.query<{
    stage: string;
    student_count: number;
    waiting_over_a_day: number;
    with_open_escalation: number;
    paused: number;
    oldest_entered_at: Date | null;
  }>(
    `SELECT student.current_stage AS stage,
            COUNT(*) AS student_count,
            SUM(student.current_stage_entered_at < :olderThan) AS waiting_over_a_day,
            SUM(EXISTS (SELECT 1 FROM cro_escalations AS escalation
                         WHERE escalation.student_id = student.id AND escalation.status = :escalationOpen)) AS with_open_escalation,
            SUM(student.is_automation_paused) AS paused,
            MIN(student.current_stage_entered_at) AS oldest_entered_at
       FROM students AS student
      WHERE 1 = 1 ${croCondition(values.croId)}
      GROUP BY student.current_stage`,
    { replacements: { ...FIXED, croId: values.croId, olderThan: sqlUtc(values.olderThan) }, type: QueryTypes.SELECT }
  );
}

export async function countSince(values: { since: Date; croId?: number }) {
  const [row] = await sequelize.query<{ enrolled: number; activated: number }>(
    `SELECT (SELECT COUNT(*) FROM students AS student
              WHERE student.created_at >= :since ${croCondition(values.croId)}) AS enrolled,
            (SELECT COUNT(*) FROM students AS student
              WHERE student.onboarding_completed_at >= :since ${croCondition(values.croId)}) AS activated`,
    { replacements: { since: sqlUtc(values.since), croId: values.croId }, type: QueryTypes.SELECT }
  );
  return row;
}

export function listOpenEscalations(croId?: number) {
  return sequelize.query<{
    id: number;
    student_id: number;
    student_name: string;
    cro_name: string | null;
    escalation_reason: string;
    stage_at_escalation: string;
    created_at: Date;
  }>(
    `SELECT escalation.id, escalation.student_id, student.name AS student_name, cro.name AS cro_name,
            escalation.escalation_reason, escalation.stage_at_escalation, escalation.created_at
       FROM cro_escalations AS escalation
       JOIN students AS student ON student.id = escalation.student_id
       LEFT JOIN staff_users AS cro ON cro.id = escalation.assigned_cro_id
      WHERE escalation.status = :escalationOpen ${croCondition(croId, 'escalation.assigned_cro_id')}
      ORDER BY escalation.created_at ASC
      LIMIT 200`,
    { replacements: { ...FIXED, croId }, type: QueryTypes.SELECT }
  );
}

export function listFailedJobs(croId?: number) {
  return sequelize.query<{
    id: number;
    student_id: number | null;
    student_name: string | null;
    cro_name: string | null;
    job_type: string;
    job_payload: Record<string, unknown> | string | null;
    last_error: string | null;
    updated_at: Date;
  }>(
    `SELECT job.id, job.student_id, student.name AS student_name, cro.name AS cro_name,
            job.job_type, job.job_payload, job.last_error, job.updated_at
       FROM scheduled_jobs AS job
       LEFT JOIN students AS student ON student.id = job.student_id
       LEFT JOIN staff_users AS cro ON cro.id = student.assigned_cro_id
      WHERE job.status = :jobFailed ${croCondition(croId)}
      ORDER BY job.updated_at DESC
      LIMIT 200`,
    { replacements: { ...FIXED, croId }, type: QueryTypes.SELECT }
  );
}

export function listUnconfirmedMessages(croId?: number) {
  return sequelize.query<{
    id: number;
    student_id: number;
    student_name: string;
    cro_name: string | null;
    channel: string;
    recipient_type: string;
    recipient_address: string;
    failure_reason: string | null;
    updated_at: Date;
  }>(
    `SELECT n.id, n.student_id, student.name AS student_name, cro.name AS cro_name, n.channel,
            n.recipient_type, n.recipient_address, n.failure_reason, n.updated_at
       FROM notifications AS n
       JOIN students AS student ON student.id = n.student_id
       LEFT JOIN staff_users AS cro ON cro.id = student.assigned_cro_id
      WHERE n.delivery_status = :unconfirmed ${croCondition(croId)}
      ORDER BY n.updated_at DESC
      LIMIT 200`,
    { replacements: { ...FIXED, croId }, type: QueryTypes.SELECT }
  );
}

/** Enrollment events that could not start onboarding (e.g. invalid phone in the payment). Not per CRO: no student yet. */
export function listFailedEnrollments() {
  return sequelize.query<{
    id: number;
    source_name: string;
    source_reference_id: string;
    processing_error: string | null;
    created_at: Date;
  }>(
    `SELECT event.id, source.display_name AS source_name, event.source_reference_id,
            event.processing_error, event.created_at
       FROM enrollment_events AS event
       JOIN enrollment_sources AS source ON source.id = event.enrollment_source_id
      WHERE event.processing_status = :enrollmentFailed
      ORDER BY event.created_at DESC
      LIMIT 200`,
    { replacements: FIXED, type: QueryTypes.SELECT }
  );
}
