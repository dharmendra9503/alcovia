import { Router } from 'express';

import type { EnrollmentResult, GrantTrialRequest } from '@alcovia/shared/api-types.ts';
import { ENROLLMENT_SOURCE_CODES } from '@alcovia/shared/statuses.ts';

import { requireStaff } from '#http/middlewares/require-staff.ts';
import { validate } from '#http/middlewares/validate.ts';

import { enroll } from './enrollment.service.ts';
import { grantTrialRules } from './enrollment.validator.ts';
import { handleRazorpayWebhook } from './razorpay-webhook.ts';

export const enrollmentRouter = Router();

/** POST /api/webhooks/razorpay — called by Razorpay. No login; the signature proves who sent it. */
enrollmentRouter.post('/webhooks/razorpay', async (req, res) => {
  const reply = await handleRazorpayWebhook(req.rawBody, req.header('x-razorpay-signature'));
  res.status(reply.httpStatus).json(reply.body);
});

/** POST /api/admin/trials — an admin grants a trial (same onboarding as a payment). */
enrollmentRouter.post('/admin/trials', requireStaff, ...grantTrialRules, validate, async (req, res) => {
  const input = req.body as GrantTrialRequest;
  const result: EnrollmentResult = await enroll({
    sourceCode: ENROLLMENT_SOURCE_CODES.ADMIN_TRIAL,
    sourceReferenceId: input.trialRequestId,
    rawPayload: { ...input, grantedByStaffId: req.staff!.id },
    details: {
      parentName: input.parentName,
      parentPhone: input.parentPhone,
      parentEmail: input.parentEmail || null,
      studentName: input.studentName,
    },
    grantedByStaffId: req.staff!.id,
  });
  res.status(result.outcome === 'CREATED' ? 201 : 200).json(result);
});
