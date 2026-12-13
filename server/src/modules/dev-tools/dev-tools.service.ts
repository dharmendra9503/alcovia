import { randomBytes } from 'crypto';

import type { SimulatePaymentRequest, SimulatePaymentResponse } from '@alcovia/shared/api-types.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { handleRazorpayWebhook } from '#modules/enrollment/razorpay-webhook.ts';
import { RAZORPAY_ENROLLMENT_EVENT, signRazorpayBody } from '#modules/enrollment/razorpay.ts';

/**
 * Test mode: pretend to be Razorpay. Builds a webhook body shaped like a real
 * `payment.captured` event, signs it with the webhook secret, and hands it to
 * the SAME handler the real webhook route uses. Delivering it 2–3 times shows
 * that duplicates start onboarding only once.
 */
export async function simulateRazorpayPayment(input: SimulatePaymentRequest): Promise<SimulatePaymentResponse> {
  const paymentId = input.paymentId?.trim() || `pay_sim_${randomBytes(7).toString('hex')}`;
  const body = {
    entity: 'event',
    event: RAZORPAY_ENROLLMENT_EVENT,
    contains: ['payment'],
    created_at: Math.floor(clock.now().getTime() / 1000),
    payload: {
      payment: {
        entity: {
          id: paymentId,
          entity: 'payment',
          amount: 4_999_00,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
          email: input.parentEmail ?? null,
          contact: input.parentPhone,
          notes: {
            parent_name: input.parentName,
            parent_phone: input.parentPhone,
            parent_email: input.parentEmail ?? '',
            student_name: input.studentName,
          },
        },
      },
    },
  };

  const rawBody = Buffer.from(JSON.stringify(body), 'utf8');
  const signature = signRazorpayBody(rawBody, config.get('RAZORPAY_WEBHOOK_SECRET'));

  const deliveries: SimulatePaymentResponse['deliveries'] = [];
  for (let attempt = 0; attempt < (input.deliveries ?? 1); attempt += 1) {
    const reply = await handleRazorpayWebhook(rawBody, signature);
    if (reply.body.result) deliveries.push({ httpStatus: reply.httpStatus, result: reply.body.result });
  }
  return { paymentId, deliveries };
}
