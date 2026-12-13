import { Router } from 'express';

import type { ParentFormAnswers } from '@alcovia/shared/api-types.ts';

import { validate } from '#http/middlewares/validate.ts';

import { submitParentForm, viewParentForm } from './parent-form-submit.service.ts';
import { submitFormRules, tokenRules } from './parent-form.validator.ts';

/**
 * Public routes for the parent form. No login: the secret link is the key
 * (256-bit HMAC token; only its hash is stored).
 */
export const parentFormRouter = Router();

/** GET /api/onboard/:token */
parentFormRouter.get('/onboard/:token', ...tokenRules, validate, async (req, res) => {
  res.json(await viewParentForm(String(req.params.token)));
});

/** POST /api/onboard/:token */
parentFormRouter.post('/onboard/:token', ...submitFormRules, validate, async (req, res) => {
  const body = req.body as ParentFormAnswers;
  const result = await submitParentForm(String(req.params.token), {
    studentName: body.studentName,
    studentPhone: body.studentPhone,
    classGrade: body.classGrade,
    schoolName: body.schoolName.trim(),
    city: body.city.trim(),
    consent: true,
  });
  res.status(result.state === 'SUBMITTED' ? 201 : 200).json(result);
});
