import type { AppDownloadResponse, AppDownloadView, StudentAppLoginResponse } from '@alcovia/shared/api-types.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { AppError, notFound, unauthorized } from '#core/errors.ts';
import { logger } from '#core/logger.ts';
import { normalizeIndianMobile } from '#core/phone.ts';
import { isValidLinkToken } from '#core/token.ts';
import sequelize from '#database/index.ts';
import { assignPublishedQuestionSet } from '#modules/onboarding-questions/onboarding.service.ts';
import { lockStudent } from '#modules/students/students.repository.ts';
import { moveStudentToStage } from '#modules/students/students.service.ts';

import { signStudentToken } from './student-app-auth.ts';
import { findStudentById, findStudentsByPhone, markAppDownloaded, recordLogin } from './student-app.repository.ts';

// ── App download (Stage 3) ───────────────────────────────────────────────────

/** GET — opening the link (or a link preview) only shows the page; it records nothing. */
export async function viewAppDownload(studentId: number, token: string): Promise<AppDownloadView> {
  if (!isValidLinkToken('app-download-link', studentId, token)) return { valid: false, studentName: null };
  const student = await findStudentById(studentId);
  return student ? { valid: true, studentName: student.name } : { valid: false, studentName: null };
}

/**
 * POST — the parent or student tapped "Download". Records the first tap
 * (students.app_downloaded_at, A76) so the CRO can tell "never downloaded"
 * from "downloaded but never logged in".
 */
export async function recordAppDownload(studentId: number, token: string): Promise<AppDownloadResponse> {
  if (!isValidLinkToken('app-download-link', studentId, token)) throw notFound('This link is not valid');
  const student = await findStudentById(studentId);
  if (!student) throw notFound('This link is not valid');
  await markAppDownloaded(studentId, clock.now());
  logger.info('app.download_tapped', { studentId });
  return { apkUrl: config.get('APK_DOWNLOAD_URL') };
}

// ── First login (Stage 3 → 4) ────────────────────────────────────────────────

/**
 * The Alcovia app's login. The APK is installed outside the Play Store, so an
 * install is invisible to us; the FIRST successful login seen by our server is
 * the proof the app is installed and works (A75). It moves the student from
 * APP_INSTALL_PENDING to IN_APP_ONBOARDING — in one transaction with the login
 * record, so it happens exactly once even if the app retries.
 *
 * The one-time code is checked by an SMS OTP provider in production; this build
 * accepts the demo code in test mode only.
 */
export async function loginStudent(phoneInput: string, otp: string): Promise<StudentAppLoginResponse> {
  if (!config.get('TEST_MODE')) {
    throw new AppError(501, 'NOT_CONFIGURED', 'OTP login needs an SMS OTP provider (not part of this build)');
  }
  if (otp !== config.get('DEMO_STUDENT_OTP')) throw unauthorized('That code is not right. Please try again.');

  const phone = normalizeIndianMobile(phoneInput);
  const [candidate] = phone ? await findStudentsByPhone(phone) : [];
  // A52: the app account comes from the parent form, so before it there is nothing to log in to.
  if (!candidate)
    throw notFound('No Alcovia account for this number yet. It is created when the parent form is submitted.');

  const { isFirstLogin, stage } = await sequelize.transaction(async t => {
    const student = await lockStudent(candidate.id, t);
    if (!student) throw notFound('Account not found');
    const now = clock.now();
    const firstLogin = student.first_login_at === null;
    await recordLogin(student.id, { at: now, isFirstLogin: firstLogin }, t);

    if (firstLogin && student.current_stage === STAGES.APP_INSTALL_PENDING) {
      await moveStudentToStage(
        {
          studentId: student.id,
          expectedFromStage: STAGES.APP_INSTALL_PENDING,
          toStage: STAGES.IN_APP_ONBOARDING,
          reason: 'First login in the Alcovia app (app installed)',
        },
        t
      );
      // A28: the student keeps the question set published right now until they finish.
      await assignPublishedQuestionSet(student.id, t);
      return { isFirstLogin: true, stage: STAGES.IN_APP_ONBOARDING };
    }
    return { isFirstLogin: firstLogin, stage: student.current_stage };
  });

  logger.info('student_app.login', { studentId: candidate.id, isFirstLogin });
  return {
    token: signStudentToken(candidate.id),
    isFirstLogin,
    student: { id: candidate.id, name: candidate.name, currentStage: stage },
  };
}
