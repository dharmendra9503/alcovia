import { UniqueConstraintError } from 'sequelize';

import type { ParentFormAnswers, ParentFormSubmitResponse, ParentFormView } from '@alcovia/shared/api-types.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import { clock } from '#core/clock.ts';
import { conflict, gone, notFound } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import { normalizeIndianMobile } from '#core/phone.ts';
import { hashToken } from '#core/token.ts';
import sequelize from '#database/index.ts';
import type { ParentModel } from '#models/Parent.ts';
import type { ParentFormLinkModel } from '#models/ParentFormLink.ts';
import type { StudentModel } from '#models/Student.ts';
import { moveStudentToStage } from '#modules/students/students.service.ts';

import {
  findFormLinkByTokenHash,
  findFormSubmission,
  insertFormSubmission,
  lockFormLink,
  markFormLinkUsed,
  updateStudentFromForm,
} from './parent-form.repository.ts';

/**
 * The parent's side of Stage 2 (public — the link itself is the key).
 * The token in the URL is hashed and looked up; the raw token is never stored.
 */

type LoadedLink = ParentFormLinkModel & { student: StudentModel & { parent: ParentModel } };

async function loadLink(token: string): Promise<LoadedLink | null> {
  return (await findFormLinkByTokenHash(hashToken(token))) as LoadedLink | null;
}

/** GET /api/onboard/:token — what the form page should show. */
export async function viewParentForm(token: string): Promise<ParentFormView> {
  const link = await loadLink(token);
  if (!link) return { state: 'NOT_FOUND', studentName: null, parentName: null, expiresAt: null };

  const base = {
    studentName: link.student.name,
    parentName: link.student.parent.name,
    expiresAt: link.expires_at.toISOString(),
  };
  // Submitted through this link or any other one (A16: single use; later changes go through the CRO).
  if (link.used_at || (await findFormSubmission(link.student_id))) return { state: 'USED', ...base };
  if (link.revoked_at || link.expires_at <= clock.now()) return { state: 'EXPIRED', ...base };
  return { state: 'OPEN', ...base };
}

/**
 * POST /api/onboard/:token — save the answers and move the student on, in ONE
 * transaction: answers saved, link closed, student phone set, and
 * moveStudentToStage(PARENT_FORM_PENDING → APP_INSTALL_PENDING), which cancels
 * the form reminders and schedules the app link.
 *
 * Double submits (two taps, two tabs) are safe: the link row is locked, and
 * parent_form_submissions has UNIQUE(student_id) — the second one gets
 * "already submitted", never a second stage move.
 */
export async function submitParentForm(token: string, answers: ParentFormAnswers): Promise<ParentFormSubmitResponse> {
  const found = await loadLink(token);
  if (!found) throw notFound('This link is not valid. Please use the latest message from Alcovia.');
  const studentName = answers.studentName.trim().replace(/\s+/g, ' ');

  try {
    return await sequelize.transaction(async t => {
      const link = await lockFormLink(found.id, t);
      if (!link) throw notFound('This link is not valid.');
      if (link.used_at) return { state: 'ALREADY_SUBMITTED', studentName: found.student.name } as const;
      if (link.revoked_at || link.expires_at <= clock.now()) {
        throw gone('This link has expired. The latest message from Alcovia has a new link.');
      }
      if (found.student.current_stage !== STAGES.PARENT_FORM_PENDING) {
        if (await findFormSubmission(found.student_id)) {
          return { state: 'ALREADY_SUBMITTED', studentName: found.student.name } as const;
        }
        throw conflict('This onboarding has already moved on. Your Alcovia counsellor will contact you.');
      }

      const now = clock.now();
      const studentPhone = normalizeIndianMobile(answers.studentPhone)!;
      await insertFormSubmission(
        {
          studentId: found.student_id,
          linkId: link.id,
          answers: { ...answers, studentName, studentPhone },
        },
        t
      );
      await markFormLinkUsed(link.id, now, t);
      await updateStudentFromForm(found.student_id, { name: studentName, phone: studentPhone }, t);
      await moveStudentToStage(
        {
          studentId: found.student_id,
          expectedFromStage: STAGES.PARENT_FORM_PENDING,
          toStage: STAGES.APP_INSTALL_PENDING,
          reason: 'Parent submitted the onboarding form',
        },
        t
      );
      logger.info('parent_form.submitted', { studentId: found.student_id, linkId: link.id });
      return { state: 'SUBMITTED', studentName } as const;
    });
  } catch (error) {
    // UNIQUE(student_id): another submit for this student won the race.
    if (error instanceof UniqueConstraintError) return { state: 'ALREADY_SUBMITTED', studentName: found.student.name };
    throw error;
  }
}
