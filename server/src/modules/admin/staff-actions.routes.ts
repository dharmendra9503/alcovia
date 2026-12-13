import { Router } from 'express';
import { body, param } from 'express-validator';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import {
  closeStudent,
  confirmUnconfirmedMessage,
  moveStudentForward,
  reassignCro,
  resendStageMessage,
  resolveEscalation,
  retryFailedJob,
  setAutomationPaused,
} from './staff-actions.service.ts';

/** Staff actions. Each one is audited (staff_audit_log) in the same transaction as the change. */
export const staffActionsRouter = Router();

const idParam = (name: string) => param(name).isInt({ min: 1 }).toInt();
const reasonBody = (field = 'reason', label = 'a reason') => {
  const message = `Write ${label} (3–500 characters)`;
  return body(field).isString().withMessage(message).bail().trim().isLength({ min: 3, max: 500 }).withMessage(message);
};
const studentId = (req: { params: Record<string, unknown> }) => Number(req.params.studentId);

staffActionsRouter.use('/admin/students/:studentId/actions', requireStaff);

/** POST /api/admin/students/:id/actions/pause | resume — { reason } */
staffActionsRouter.post(
  '/admin/students/:studentId/actions/pause',
  idParam('studentId'),
  reasonBody(),
  validate,
  async (req, res) => {
    res.json(await setAutomationPaused(studentId(req), true, req.staff!.id, req.body.reason));
  }
);
staffActionsRouter.post(
  '/admin/students/:studentId/actions/resume',
  idParam('studentId'),
  reasonBody(),
  validate,
  async (req, res) => {
    res.json(await setAutomationPaused(studentId(req), false, req.staff!.id, req.body.reason));
  }
);

/** POST …/resend — the current stage's message, through the normal sender. */
staffActionsRouter.post(
  '/admin/students/:studentId/actions/resend',
  idParam('studentId'),
  validate,
  async (req, res) => {
    res.json(await resendStageMessage(studentId(req), req.staff!.id));
  }
);

/** POST …/move-forward — { reason }; one stage only (A53). */
staffActionsRouter.post(
  '/admin/students/:studentId/actions/move-forward',
  idParam('studentId'),
  reasonBody(),
  validate,
  async (req, res) => {
    res.json(await moveStudentForward(studentId(req), req.staff!.id, req.body.reason));
  }
);

/** POST …/close — { reason } */
staffActionsRouter.post(
  '/admin/students/:studentId/actions/close',
  idParam('studentId'),
  reasonBody(),
  validate,
  async (req, res) => {
    res.json(await closeStudent(studentId(req), req.staff!.id, req.body.reason));
  }
);

/** POST …/reassign — { croId } */
staffActionsRouter.post(
  '/admin/students/:studentId/actions/reassign',
  idParam('studentId'),
  body('croId').isInt({ min: 1 }).toInt(),
  validate,
  async (req, res) => {
    res.json(await reassignCro(studentId(req), req.staff!.id, Number(req.body.croId)));
  }
);

/** POST /api/admin/escalations/:id/resolve — { note } */
staffActionsRouter.post(
  '/admin/escalations/:escalationId/resolve',
  requireStaff,
  idParam('escalationId'),
  reasonBody('note', 'how it was handled'),
  validate,
  async (req, res) => {
    res.json(await resolveEscalation(Number(req.params.escalationId), req.staff!.id, req.body.note));
  }
);

/** POST /api/admin/jobs/:id/retry */
staffActionsRouter.post('/admin/jobs/:jobId/retry', requireStaff, idParam('jobId'), validate, async (req, res) => {
  res.json(await retryFailedJob(Number(req.params.jobId), req.staff!.id));
});

/** POST /api/admin/notifications/:id/confirm — { wasDelivered } */
staffActionsRouter.post(
  '/admin/notifications/:notificationId/confirm',
  requireStaff,
  idParam('notificationId'),
  body('wasDelivered').isBoolean({ strict: true }),
  validate,
  async (req, res) => {
    res.json(await confirmUnconfirmedMessage(Number(req.params.notificationId), req.staff!.id, req.body.wasDelivered));
  }
);
