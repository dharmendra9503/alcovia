import type { EnrollmentResult } from '@alcovia/shared/api-types.ts';
import { ENROLLMENT_SOURCE_CODES } from '@alcovia/shared/statuses.ts';

import { config } from '#config/env.config.ts';
import { logger } from '#core/logger.ts';

import { enroll } from './enrollment.service.ts';
import { parseRazorpayEvent, verifyRazorpaySignature } from './razorpay.ts';

export interface WebhookReply {
  httpStatus: number;
  body: { status: 'processed' | 'ignored' | 'rejected'; message: string; result?: EnrollmentResult };
}

/**
 * Handles one Razorpay webhook delivery. Used by the real route AND by the
 * test-mode payment simulator, so the demo goes through exactly the same code.
 *
 * Replies 200 for everything we have recorded — even FAILED or duplicate —
 * because a non-2xx makes Razorpay retry, and retrying will not fix bad data.
 * Only a bad signature gets 401 (it is not from Razorpay).
 */
export async function handleRazorpayWebhook(
  rawBody: Buffer | undefined,
  signature: string | undefined
): Promise<WebhookReply> {
  if (!verifyRazorpaySignature(rawBody, signature, config.get('RAZORPAY_WEBHOOK_SECRET'))) {
    logger.warn('razorpay.bad_signature', {});
    return { httpStatus: 401, body: { status: 'rejected', message: 'Invalid signature' } };
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawBody!.toString('utf8')) as Record<string, unknown>;
  } catch {
    return { httpStatus: 400, body: { status: 'rejected', message: 'Body is not JSON' } };
  }

  const parsed = parseRazorpayEvent(parsedBody);
  if (parsed.kind === 'ignore') {
    return { httpStatus: 200, body: { status: 'ignored', message: parsed.reason } };
  }

  const result = await enroll({
    sourceCode: ENROLLMENT_SOURCE_CODES.RAZORPAY,
    sourceReferenceId: parsed.paymentId,
    rawPayload: parsedBody,
    details: parsed.details,
  });
  return { httpStatus: 200, body: { status: 'processed', message: result.message, result } };
}
