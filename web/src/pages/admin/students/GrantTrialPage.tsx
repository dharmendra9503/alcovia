import { useState, type FormEvent } from 'react';

import type { EnrollmentResult, GrantTrialRequest } from '@alcovia/shared/api-types.ts';

import { ApiRequestError, api } from '../../../api/client.ts';
import { EnrollmentResultAlert } from '../../../components/EnrollmentResultAlert.tsx';
import { Alert, Button, Card, Highlight, PageHeader, TextField } from '../../../components/ui/index.ts';

const EMPTY_FORM = { parentName: '', parentPhone: '', parentEmail: '', studentName: '' };

/**
 * Admin grants a trial. The trial request id is created when the form opens
 * (A12): a double-click or a retry sends the same id, so onboarding starts once.
 */
export default function GrantTrialPage() {
  const [trialRequestId, setTrialRequestId] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EnrollmentResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = (field: keyof typeof EMPTY_FORM) => (event: { target: { value: string } }) =>
    setForm(current => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const body: GrantTrialRequest = { trialRequestId, ...form, parentEmail: form.parentEmail || null };
      setResult(await api.post<EnrollmentResult>('/admin/trials', body));
    } catch (err) {
      if (err instanceof ApiRequestError && Array.isArray(err.details)) {
        const errors: Record<string, string> = {};
        for (const issue of err.details as Array<{ field?: string; message: string }>) {
          if (issue.field) errors[issue.field] = issue.message;
        }
        setFieldErrors(errors);
      } else {
        setError((err as Error).message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function startAnother() {
    setTrialRequestId(crypto.randomUUID());
    setForm(EMPTY_FORM);
    setResult(null);
  }

  return (
    <>
      <PageHeader
        eyebrow="Onboarding"
        title={
          <>
            Grant a <Highlight>trial</Highlight>
          </>
        }
        description="Starts the same onboarding as a payment: form link to the parent, CRO alerted."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Parent name"
                value={form.parentName}
                onChange={update('parentName')}
                error={fieldErrors.parentName}
                required
              />
              <TextField
                label="Parent mobile"
                type="tel"
                placeholder="98765 43210"
                hint="Indian mobile. WhatsApp first, SMS if that fails."
                value={form.parentPhone}
                onChange={update('parentPhone')}
                error={fieldErrors.parentPhone}
                required
              />
              <TextField
                label="Parent email (optional)"
                type="email"
                value={form.parentEmail}
                onChange={update('parentEmail')}
                error={fieldErrors.parentEmail}
              />
              <TextField
                label="Student name"
                value={form.studentName}
                onChange={update('studentName')}
                error={fieldErrors.studentName}
                required
              />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" isLoading={isSubmitting}>
                Grant trial
              </Button>
              {result && (
                <Button variant="ghost" onClick={startAnother}>
                  Grant another
                </Button>
              )}
            </div>
            {result && <EnrollmentResultAlert result={result} />}
          </form>
        </Card>
        <Card title="Duplicate-safe" tone="dark">
          <p className="text-xs leading-relaxed text-cream/85">
            This form has request id <code className="break-all bg-white/10 text-gold-300">{trialRequestId}</code>.
            Clicking “Grant trial” twice sends the same id, and the database accepts it only once.
          </p>
        </Card>
      </div>
    </>
  );
}
