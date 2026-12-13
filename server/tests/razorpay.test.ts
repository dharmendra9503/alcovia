import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseRazorpayEvent, signRazorpayBody, verifyRazorpaySignature } from '#modules/enrollment/razorpay.ts';

const SECRET = 'test_webhook_secret';

function capturedPayment(notes: Record<string, unknown> | unknown[], extra: Record<string, unknown> = {}) {
  return {
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_123', status: 'captured', notes, ...extra } } },
  };
}

describe('Razorpay webhook signature', () => {
  const body = Buffer.from(JSON.stringify(capturedPayment({})));

  it('accepts the signature Razorpay would send', () => {
    assert.ok(verifyRazorpaySignature(body, signRazorpayBody(body, SECRET), SECRET));
  });

  it('rejects a missing or wrong signature, or a changed body', () => {
    assert.equal(verifyRazorpaySignature(body, undefined, SECRET), false);
    assert.equal(verifyRazorpaySignature(body, 'abc', SECRET), false);
    assert.equal(verifyRazorpaySignature(body, signRazorpayBody(body, 'other_secret'), SECRET), false);
    const tampered = Buffer.from(body.toString().replace('pay_123', 'pay_999'));
    assert.equal(verifyRazorpaySignature(tampered, signRazorpayBody(body, SECRET), SECRET), false);
  });
});

describe('parseRazorpayEvent', () => {
  it('reads the enrollment details from the payment notes', () => {
    const parsed = parseRazorpayEvent(
      capturedPayment({
        parent_name: ' Meera Iyer ',
        parent_phone: '9876543210',
        parent_email: 'meera@example.com',
        student_name: 'Aarav',
      })
    );
    assert.deepEqual(parsed, {
      kind: 'payment',
      paymentId: 'pay_123',
      details: {
        parentName: 'Meera Iyer',
        parentPhone: '9876543210',
        parentEmail: 'meera@example.com',
        studentName: 'Aarav',
      },
    });
  });

  it('falls back to the checkout contact and email when notes lack them', () => {
    const parsed = parseRazorpayEvent(
      capturedPayment({ parent_name: 'Meera', student_name: 'Aarav' }, { contact: '+919876543210', email: 'm@x.com' })
    );
    assert.equal(parsed.kind, 'payment');
    if (parsed.kind === 'payment') {
      assert.equal(parsed.details.parentPhone, '+919876543210');
      assert.equal(parsed.details.parentEmail, 'm@x.com');
    }
  });

  it('handles empty notes sent as an array', () => {
    const parsed = parseRazorpayEvent(capturedPayment([]));
    assert.equal(parsed.kind, 'payment');
  });

  it('ignores events that do not start onboarding', () => {
    assert.equal(parseRazorpayEvent({ event: 'payment.failed' }).kind, 'ignore');
    assert.equal(parseRazorpayEvent({ event: 'refund.created' }).kind, 'ignore');
    assert.equal(parseRazorpayEvent(null).kind, 'ignore');
  });
});
