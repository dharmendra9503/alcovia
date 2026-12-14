import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Razorpay webhook helpers. Pure functions: no database, easy to unit test.
 *
 * Razorpay signs the exact request bytes: X-Razorpay-Signature =
 * hex(HMAC-SHA256(raw body, webhook secret)). We must check the RAW bytes —
 * re-serialising the parsed JSON can change spacing and break the check.
 */

export function signRazorpayBody(rawBody: Buffer | string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyRazorpaySignature(
  rawBody: Buffer | undefined,
  signature: string | undefined,
  secret: string
): boolean {
  if (!rawBody || !signature) return false;
  const expected = Buffer.from(signRazorpayBody(rawBody, secret), 'utf8');
  const received = Buffer.from(signature, 'utf8');
  // timingSafeEqual: comparing byte by byte in constant time does not leak how much matched.
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Details the checkout collects in payment "notes" (A6). Raw strings: validated by the enrollment service. */
export interface EnrollmentDetailsInput {
  parentName: string;
  parentPhone: string;
  parentEmail: string | null;
  studentName: string;
}

export type ParsedRazorpayEvent =
  { kind: 'ignore'; reason: string } | { kind: 'payment'; paymentId: string; details: EnrollmentDetailsInput };

/** The event that starts onboarding. Others (refunds, failed payments…) are acknowledged and ignored. */
export const RAZORPAY_ENROLLMENT_EVENT = 'payment.captured';

interface RazorpayWebhookBody {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        status?: string;
        email?: string | null;
        contact?: string | null;
        notes?: Record<string, unknown> | unknown[];
      };
    };
  };
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export function parseRazorpayEvent(body: unknown): ParsedRazorpayEvent {
  const event = (body ?? {}) as RazorpayWebhookBody;
  if (event.event !== RAZORPAY_ENROLLMENT_EVENT) {
    return {
      kind: 'ignore',
      reason: `Ignored: this Razorpay event (${event.event ?? 'unknown'}) does not start onboarding. Only a captured payment does.`,
    };
  }
  const payment = event.payload?.payment?.entity;
  const paymentId = text(payment?.id);
  if (!payment || !paymentId) return { kind: 'ignore', reason: 'Ignored: the payment ID is missing.' };

  // Razorpay sends notes as {} when set, or [] when empty.
  const notes = payment.notes && !Array.isArray(payment.notes) ? payment.notes : {};
  return {
    kind: 'payment',
    paymentId,
    details: {
      parentName: text(notes.parent_name),
      // The checkout's own contact fields are the fallback when the notes lack them.
      parentPhone: text(notes.parent_phone) || text(payment.contact),
      parentEmail: text(notes.parent_email) || text(payment.email) || null,
      studentName: text(notes.student_name),
    },
  };
}
