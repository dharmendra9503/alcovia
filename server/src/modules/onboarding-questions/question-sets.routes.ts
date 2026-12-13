import { Router } from 'express';

import type { QuestionSetListResponse, SaveQuestionSetRequest } from '@alcovia/shared/api-types.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import {
  createDraft,
  deleteDraft,
  getQuestionSet,
  listQuestionSets,
  publishDraft,
  saveDraft,
} from './question-sets.service.ts';
import { saveDraftRules, setIdRules } from './question-sets.validator.ts';

/** Admin: onboarding question sets (versions, drafts, publish). */
export const questionSetsRouter = Router();

questionSetsRouter.use('/admin/question-sets', requireStaff);

/** GET /api/admin/question-sets */
questionSetsRouter.get('/admin/question-sets', async (_req, res) => {
  const body: QuestionSetListResponse = { sets: await listQuestionSets() };
  res.json(body);
});

/** POST /api/admin/question-sets/drafts — copy the live set into a new draft (or return the open draft). */
questionSetsRouter.post('/admin/question-sets/drafts', async (req, res) => {
  res.status(201).json(await createDraft(req.staff!.id));
});

/** GET /api/admin/question-sets/:setId */
questionSetsRouter.get('/admin/question-sets/:setId', ...setIdRules, validate, async (req, res) => {
  res.json(await getQuestionSet(Number(req.params.setId)));
});

/** PUT /api/admin/question-sets/:setId — save a draft. */
questionSetsRouter.put('/admin/question-sets/:setId', ...saveDraftRules, validate, async (req, res) => {
  res.json(await saveDraft(Number(req.params.setId), req.body as SaveQuestionSetRequest));
});

/** POST /api/admin/question-sets/:setId/publish */
questionSetsRouter.post('/admin/question-sets/:setId/publish', ...setIdRules, validate, async (req, res) => {
  res.json(await publishDraft(Number(req.params.setId), req.staff!.id));
});

/** DELETE /api/admin/question-sets/:setId — throw a draft away. */
questionSetsRouter.delete('/admin/question-sets/:setId', ...setIdRules, validate, async (req, res) => {
  await deleteDraft(Number(req.params.setId));
  res.status(204).end();
});
