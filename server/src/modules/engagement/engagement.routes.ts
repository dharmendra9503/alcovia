import { Router } from 'express';
import { body } from 'express-validator';

import type { SaveStudyLogRequest } from '@alcovia/shared/api-types.ts';

import { validate } from '#http/middlewares/validate.ts';
import { requireStudent } from '#modules/student-app/student-app-auth.ts';

import { getStudyLogState, saveTodayStudyLog } from './engagement.service.ts';

/** What the Alcovia app calls for daily study logs (the simulator calls the same). */
export const engagementRouter = Router();

/** GET /api/student-app/study-logs */
engagementRouter.get('/student-app/study-logs', requireStudent, async (_req, res) => {
  res.json(await getStudyLogState(res.locals.studentId as number));
});

/** POST /api/student-app/study-logs/today — { entries: [{ subjectId, topic, minutes }], reflection? } */
engagementRouter.post(
  '/student-app/study-logs/today',
  requireStudent,
  body('entries').isArray({ min: 1, max: 10 }).withMessage('Add at least one subject'),
  body('entries.*.subjectId').isInt({ min: 1 }).toInt(),
  body('entries.*.topic').isString().trim().isLength({ min: 2, max: 255 }).withMessage('Write what you studied'),
  body('entries.*.minutes').isInt({ min: 5, max: 600 }).toInt().withMessage('Minutes: 5 to 600'),
  body('reflection').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  validate,
  async (req, res) => {
    res.json(await saveTodayStudyLog(res.locals.studentId as number, req.body as SaveStudyLogRequest));
  }
);
