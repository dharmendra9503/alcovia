import { Router } from 'express';

import type { SubmitAnswerRequest } from '@alcovia/shared/api-types.ts';

import { validate } from '#http/middlewares/validate.ts';
import { requireStudent } from '#modules/student-app/student-app-auth.ts';

import { stateRules, submitAnswerRules } from './onboarding-questions.validator.ts';
import { getOnboardingState, submitOnboardingAnswer } from './onboarding.service.ts';

/** What the Alcovia app calls for onboarding (the simulator calls the same). */
export const onboardingQuestionsRouter = Router();

/** GET /api/student-app/onboarding?focus=<question key> — next question (or an earlier one to change). */
onboardingQuestionsRouter.get('/student-app/onboarding', requireStudent, ...stateRules, validate, async (req, res) => {
  const focus = typeof req.query.focus === 'string' ? req.query.focus : undefined;
  res.json(await getOnboardingState(res.locals.studentId as number, focus));
});

/** POST /api/student-app/onboarding/answers — { questionKey, value }; replies with the new state. */
onboardingQuestionsRouter.post(
  '/student-app/onboarding/answers',
  requireStudent,
  ...submitAnswerRules,
  validate,
  async (req, res) => {
    const { questionKey, value } = req.body as SubmitAnswerRequest;
    res.json(await submitOnboardingAnswer(res.locals.studentId as number, questionKey, value));
  }
);
