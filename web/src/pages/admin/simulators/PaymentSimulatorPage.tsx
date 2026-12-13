import { useState, type FormEvent } from 'react';

import type { SimulatePaymentRequest, SimulatePaymentResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { EnrollmentResultAlert } from '../../../components/EnrollmentResultAlert.tsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  Highlight,
  PageHeader,
  SelectField,
  TextField,
} from '../../../components/ui/index.ts';

const SAMPLE = {
  parentName: 'Meera Iyer',
  parentPhone: '98765 43210',
  parentEmail: 'meera.iyer@example.com',
  studentName: 'Aarav Iyer',
  paymentId: '',
  deliveries: '1',
};

/**
 * Test mode: pretend to be Razorpay. The server builds a real-shaped
 * payment.captured webhook, signs it, and runs it through the real handler.
 */
export default function PaymentSimulatorPage() {
  const [form, setForm] = useState(SAMPLE);
  const [response, setResponse] = useState<SimulatePaymentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = (field: keyof typeof SAMPLE) => (event: { target: { value: string } }) =>
    setForm(current => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const body: SimulatePaymentRequest = {
        parentName: form.parentName,
        parentPhone: form.parentPhone,
        parentEmail: form.parentEmail || null,
        studentName: form.studentName,
        paymentId: form.paymentId || null,
        deliveries: Number(form.deliveries),
      };
      const result = await api.post<SimulatePaymentResponse>('/dev/razorpay/payments', body);
      setResponse(result);
      setForm(current => ({ ...current, paymentId: result.paymentId }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Demo tools · test mode"
        title={
          <span className="flex items-center gap-3">
            <span>
              Razorpay <Highlight>payment</Highlight>
            </span>
            <Badge tone="gold">Test mode</Badge>
          </span>
        }
        description="Sends a signed payment.captured webhook through the real handler — the same path a live payment takes."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Checkout details"
          description="What Razorpay sends in the payment notes."
        >
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Parent name" value={form.parentName} onChange={update('parentName')} />
              <TextField
                label="Parent mobile"
                value={form.parentPhone}
                onChange={update('parentPhone')}
                hint="Try 12345 to see a failed event."
              />
              <TextField label="Parent email" value={form.parentEmail} onChange={update('parentEmail')} />
              <TextField label="Student name" value={form.studentName} onChange={update('studentName')} />
              <TextField
                label="Payment id"
                placeholder="generated when empty"
                value={form.paymentId}
                onChange={update('paymentId')}
                hint="Keep the same id and send again to test duplicates."
              />
              <SelectField
                label="Deliver the webhook"
                value={form.deliveries}
                onChange={update('deliveries')}
                options={[
                  { value: '1', label: 'Once' },
                  { value: '2', label: 'Twice (Razorpay retry)' },
                  { value: '3', label: '3 times' },
                ]}
              />
            </div>
            <div className="flex gap-3">
              <Button type="submit" isLoading={isSubmitting}>
                Send payment webhook
              </Button>
              <Button variant="ghost" onClick={() => setForm(current => ({ ...current, paymentId: '' }))}>
                New payment id
              </Button>
            </div>
          </form>
        </Card>
        <Card title="What happened">
          {!response ? (
            <p className="text-xs text-ink-500">Send a payment to see the server’s answer for each delivery.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] text-ink-500">
                Payment <code>{response.paymentId}</code>
              </p>
              {response.deliveries.map((delivery, index) => (
                <div key={index}>
                  <p className="mb-1 text-xs font-medium text-ink-500">
                    Delivery {index + 1} · HTTP {delivery.httpStatus}
                  </p>
                  <EnrollmentResultAlert result={delivery.result} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
