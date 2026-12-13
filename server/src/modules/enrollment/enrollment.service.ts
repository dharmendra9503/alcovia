import { UniqueConstraintError } from 'sequelize';

import type { EnrollmentResult } from '@alcovia/shared/api-types.ts';
import { AUDIT_ACTION_TYPES, ENROLLMENT_PROCESSING_STATUSES } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import { normalizeIndianMobile } from '#core/phone.ts';
import sequelize from '#database/index.ts';
import {
  findOnboardingStudentByParentAndName,
  findParentByPhone,
  insertParent,
  setParentEmail,
} from '#modules/students/students.repository.ts';
import { startOnboarding } from '#modules/students/students.service.ts';

import {
  findActiveSourceByCode,
  findEnrollmentEvent,
  finishEnrollmentEvent,
  insertAuditLog,
  insertEnrollmentEvent,
} from './enrollment.repository.ts';
import type { EnrollmentDetailsInput } from './razorpay.ts';

/**
 * Stage 1 — trigger. Every way in (Razorpay payment, admin trial, a future
 * gateway…) ends in enroll(), so they all behave the same.
 *
 * Duplicate protection is the database's job: enrollment_events has
 * UNIQUE (enrollment_source_id, source_reference_id). The second delivery of a
 * payment fails that INSERT, the whole transaction rolls back, and we answer
 * "already received". No check-then-insert race is possible.
 */

export interface EnrollRequest {
  /** enrollment_sources.code, e.g. RAZORPAY or ADMIN_TRIAL */
  sourceCode: string;
  /** Payment id, or the trial request id created when the admin opened the form. */
  sourceReferenceId: string;
  rawPayload: Record<string, unknown>;
  details: EnrollmentDetailsInput;
  grantedByStaffId?: number | null;
}

interface CleanDetails {
  parentName: string;
  parentPhone: string;
  parentEmail: string | null;
  studentName: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Checks and normalises the details. Returns the problems found, or clean values. */
export function cleanEnrollmentDetails(input: EnrollmentDetailsInput): { details?: CleanDetails; problems: string[] } {
  const problems: string[] = [];
  const parentName = tidyName(input.parentName);
  const studentName = tidyName(input.studentName);
  const parentPhone = normalizeIndianMobile(input.parentPhone);
  const parentEmail = input.parentEmail ? input.parentEmail.trim().toLowerCase() : null;

  if (parentName.length < 2) problems.push('parent name is missing');
  if (studentName.length < 2) problems.push('student name is missing');
  if (!parentPhone) problems.push(`parent phone "${input.parentPhone}" is not a valid Indian mobile number`);
  if (parentEmail && !EMAIL_PATTERN.test(parentEmail)) problems.push(`parent email "${parentEmail}" is not valid`);

  if (problems.length > 0) return { problems };
  return { details: { parentName, studentName, parentPhone: parentPhone!, parentEmail }, problems };
}

function isDuplicateEnrollmentEvent(error: unknown): boolean {
  if (!(error instanceof UniqueConstraintError)) return false;
  const sqlMessage = String((error.parent as { sqlMessage?: string } | undefined)?.sqlMessage ?? '');
  return sqlMessage.includes('enrollment_events_source_reference_unique');
}

export async function enroll(request: EnrollRequest): Promise<EnrollmentResult> {
  const source = await findActiveSourceByCode(request.sourceCode);
  if (!source) throw new Error(`Enrollment source ${request.sourceCode} is not set up or not active`);
  const grantedByStaffId = request.grantedByStaffId ?? null;

  const duplicateResult = async (): Promise<EnrollmentResult> => {
    const existing = await findEnrollmentEvent(source.id, request.sourceReferenceId);
    return {
      outcome: 'DUPLICATE_EVENT',
      enrollmentEventId: existing?.id ?? null,
      studentId: existing?.student_id ?? null,
      message: `${source.display_name} ${request.sourceReferenceId} was already received. Nothing was done again.`,
    };
  };

  // Unusable details: keep the event (so staff can see it and fix it by hand), start nothing.
  const { details, problems } = cleanEnrollmentDetails(request.details);
  if (!details) {
    const error = `Cannot start onboarding: ${problems.join('; ')}`;
    try {
      const event = await insertEnrollmentEvent({
        sourceId: source.id,
        sourceReferenceId: request.sourceReferenceId,
        rawPayload: request.rawPayload,
        grantedByStaffId,
        status: ENROLLMENT_PROCESSING_STATUSES.FAILED,
        error,
      });
      logger.warn('enrollment.failed', { eventId: event.id, source: source.code, error });
      return { outcome: 'FAILED', enrollmentEventId: event.id, studentId: null, message: error };
    } catch (insertError) {
      if (isDuplicateEnrollmentEvent(insertError)) return duplicateResult();
      throw insertError;
    }
  }

  try {
    return await sequelize.transaction(async t => {
      const now = clock.now();
      const event = await insertEnrollmentEvent(
        {
          sourceId: source.id,
          sourceReferenceId: request.sourceReferenceId,
          rawPayload: request.rawPayload,
          grantedByStaffId,
          status: ENROLLMENT_PROCESSING_STATUSES.RECEIVED,
        },
        t
      );

      // Same phone = same parent (siblings share a parent). Keep the first name; add an email if we had none.
      let parent = await findParentByPhone(details.parentPhone, t);
      if (!parent) {
        parent = await insertParent(
          { name: details.parentName, phone: details.parentPhone, email: details.parentEmail },
          t
        );
      } else if (!parent.email && details.parentEmail) {
        await setParentEmail(parent.id, details.parentEmail, t);
      }

      // A second payment for a child who is already onboarding must not start a second onboarding.
      const alreadyOnboarding = await findOnboardingStudentByParentAndName(parent.id, details.studentName, t);
      if (alreadyOnboarding) {
        const message = `${details.studentName} is already onboarding (student #${alreadyOnboarding.id}). Event linked, nothing new started.`;
        await finishEnrollmentEvent(
          event.id,
          {
            status: ENROLLMENT_PROCESSING_STATUSES.IGNORED,
            studentId: alreadyOnboarding.id,
            processedAt: now,
            error: message,
          },
          t
        );
        return { outcome: 'ALREADY_ENROLLED', enrollmentEventId: event.id, studentId: alreadyOnboarding.id, message };
      }

      const student = await startOnboarding(
        {
          parentId: parent.id,
          studentName: details.studentName,
          reason: `Enrolled via ${source.display_name} (${request.sourceReferenceId})`,
          staffId: grantedByStaffId,
        },
        t
      );
      await finishEnrollmentEvent(
        event.id,
        { status: ENROLLMENT_PROCESSING_STATUSES.PROCESSED, studentId: student.id, processedAt: now },
        t
      );
      if (grantedByStaffId) {
        await insertAuditLog(
          {
            staffId: grantedByStaffId,
            studentId: student.id,
            actionType: AUDIT_ACTION_TYPES.GRANT_TRIAL,
            details: { trialRequestId: request.sourceReferenceId, studentName: details.studentName },
          },
          t
        );
      }

      logger.info('enrollment.created', { eventId: event.id, studentId: student.id, source: source.code });
      return {
        outcome: 'CREATED',
        enrollmentEventId: event.id,
        studentId: student.id,
        message: `Onboarding started for ${details.studentName}.`,
      };
    });
  } catch (error) {
    if (isDuplicateEnrollmentEvent(error)) return duplicateResult();
    throw error;
  }
}
