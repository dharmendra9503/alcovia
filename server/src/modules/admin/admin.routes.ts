import { Router } from 'express';
import { query } from 'express-validator';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { getAttention, getPipeline } from './admin.service.ts';

/** Admin overview: pipeline and Needs attention. Both accept ?croId= to see one CRO's students. */
export const adminRouter = Router();

const croRules = [query('croId').optional({ values: 'falsy' }).isInt({ min: 1 }).toInt()];
const croIdOf = (value: unknown) => (value ? Number(value) : undefined);

/** GET /api/admin/pipeline */
adminRouter.get('/admin/pipeline', requireStaff, ...croRules, validate, async (req, res) => {
  res.json(await getPipeline(croIdOf(req.query.croId)));
});

/** GET /api/admin/attention */
adminRouter.get('/admin/attention', requireStaff, ...croRules, validate, async (req, res) => {
  res.json(await getAttention(croIdOf(req.query.croId)));
});
