import { Router } from 'express';

import type { StudentAppLoginRequest } from '@alcovia/shared/api-types.ts';

import { validate } from '#http/middlewares/validate.ts';

import { requireStudent } from './student-app-auth.ts';
import { findStudentById } from './student-app.repository.ts';
import { loginStudent, recordAppDownload, viewAppDownload } from './student-app.service.ts';
import { appLinkRules, loginRules } from './student-app.validator.ts';

/** Routes the parent's browser and the Alcovia app call (the simulator calls the same ones). */
export const studentAppRouter = Router();

/** GET /api/app-download/:studentId/:token — the download page (records nothing). */
studentAppRouter.get('/app-download/:studentId/:token', ...appLinkRules, validate, async (req, res) => {
  res.json(await viewAppDownload(Number(req.params.studentId), String(req.params.token)));
});

/** POST /api/app-download/:studentId/:token — "Download" tapped. */
studentAppRouter.post('/app-download/:studentId/:token', ...appLinkRules, validate, async (req, res) => {
  res.json(await recordAppDownload(Number(req.params.studentId), String(req.params.token)));
});

/** POST /api/student-app/login — phone + one-time code. The first login moves the student to stage 4. */
studentAppRouter.post('/student-app/login', ...loginRules, validate, async (req, res) => {
  const { phone, otp } = req.body as StudentAppLoginRequest;
  res.json(await loginStudent(phone, otp));
});

/** GET /api/student-app/me — who the token belongs to (Phase 5 adds the onboarding questions). */
studentAppRouter.get('/student-app/me', requireStudent, async (_req, res) => {
  const student = await findStudentById(res.locals.studentId as number);
  res.json({ student: student && { id: student.id, name: student.name, currentStage: student.current_stage } });
});
