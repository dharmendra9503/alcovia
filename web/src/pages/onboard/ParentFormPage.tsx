import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';

import type { ParentFormAnswers, ParentFormSubmitResponse, ParentFormView } from '@alcovia/shared/api-types.ts';

import { ApiRequestError, api } from '../../api/client.ts';
import { BrandLogo } from '../../components/BrandLogo.tsx';
import { ChoiceChips } from '../../components/onboard/ChoiceChips.tsx';
import { DarkTextField } from '../../components/onboard/DarkTextField.tsx';
import { GoldButton } from '../../components/onboard/GoldButton.tsx';
import { Spinner } from '../../components/ui/index.ts';

const CLASSES = ['6', '7', '8', '9', '10', '11', '12'].map(value => ({ value, label: value }));

/**
 * /onboard/:token — what the parent opens from WhatsApp, SMS or email.
 * Public, phone-first, in Alcovia's forest and gold. The fields are the demo's
 * sample fields (A17); answers are stored as JSON.
 */
export default function ParentFormPage() {
  const { token = '' } = useParams();
  const [view, setView] = useState<ParentFormView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Omit<ParentFormAnswers, 'consent'> & { consent: boolean }>({
    studentName: '',
    studentPhone: '',
    classGrade: '',
    schoolName: '',
    city: '',
    consent: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ParentFormSubmitResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    api
      .get<ParentFormView>(`/onboard/${token}`)
      .then(data => {
        setView(data);
        if (data.studentName) setAnswers(current => ({ ...current, studentName: data.studentName! }));
      })
      .catch((err: Error) => setLoadError(err.message));
  }, [token]);

  const set = (field: keyof typeof answers) => (value: string | boolean) =>
    setAnswers(current => ({ ...current, [field]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      setResult(await api.post<ParentFormSubmitResponse>(`/onboard/${token}`, answers));
    } catch (err) {
      if (err instanceof ApiRequestError && Array.isArray(err.details)) {
        const errors: Record<string, string> = {};
        for (const issue of err.details as Array<{ field?: string; message: string }>) {
          if (issue.field && !errors[issue.field]) errors[issue.field] = issue.message;
        }
        setFieldErrors(errors);
      } else {
        setSubmitError((err as Error).message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  let content: ReactNode;
  if (loadError) {
    content = <Message title="Something went wrong">{loadError}. Please try again in a moment.</Message>;
  } else if (!view) {
    content = (
      <div className="flex justify-center py-16 text-gold-400">
        <Spinner className="size-6" />
      </div>
    );
  } else if (result) {
    content = (
      <Message title={result.state === 'SUBMITTED' ? 'All done — thank you!' : 'Already submitted'} tone="success">
        {result.state === 'SUBMITTED'
          ? `We've saved ${result.studentName}'s details. You'll get the Alcovia app link on WhatsApp in a moment.`
          : `${result.studentName}'s form was already submitted. To change anything, reply to our message and your counsellor will help.`}
      </Message>
    );
  } else if (view.state === 'NOT_FOUND') {
    content = <Message title="This link doesn't work">Please open the link from the latest Alcovia message.</Message>;
  } else if (view.state === 'USED') {
    content = (
      <Message title="Already submitted" tone="success">
        {view.studentName}'s form is complete. To change anything, reply to our message and your counsellor will help.
      </Message>
    );
  } else if (view.state === 'EXPIRED') {
    content = (
      <Message title="This link has expired">
        For safety, links work for 7 days. Our latest message to you has a fresh link.
      </Message>
    );
  } else {
    content = (
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <p className="eyebrow text-[11px] text-gold-400">Step 1 of 2 · Parent form</p>
          <h1 className="mt-2 text-[22px] leading-snug font-semibold text-ink-50">
            Hi {view.parentName?.split(' ')[0]}, let's get{' '}
            <span className="text-gold-400 italic">{view.studentName}</span> started
          </h1>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-50/55">
            Two minutes. Then we'll send the Alcovia app link.
          </p>
        </div>

        <DarkTextField
          label="Student's name"
          value={answers.studentName}
          onChange={event => set('studentName')(event.target.value)}
          error={fieldErrors.studentName}
          autoComplete="off"
        />
        <DarkTextField
          label="Student's mobile number"
          type="tel"
          inputMode="tel"
          placeholder="98765 43210"
          hint="They'll use this number to log in to the app."
          value={answers.studentPhone}
          onChange={event => set('studentPhone')(event.target.value)}
          error={fieldErrors.studentPhone}
        />
        <ChoiceChips
          label="Class"
          options={CLASSES}
          value={answers.classGrade}
          onChange={value => set('classGrade')(value)}
          error={fieldErrors.classGrade}
        />
        <DarkTextField
          label="School"
          value={answers.schoolName}
          onChange={event => set('schoolName')(event.target.value)}
          error={fieldErrors.schoolName}
        />
        <DarkTextField
          label="City"
          value={answers.city}
          onChange={event => set('city')(event.target.value)}
          error={fieldErrors.city}
        />

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
          <input
            type="checkbox"
            checked={answers.consent}
            onChange={event => set('consent')(event.target.checked)}
            className="mt-0.5 size-4 accent-gold-400"
          />
          <span className="text-[12px] leading-relaxed text-ink-50/75">
            I agree that Alcovia may contact me and my child about the program on WhatsApp, SMS and email.
          </span>
        </label>
        {fieldErrors.consent && <p className="-mt-3 text-[11px] text-maroon-100">{fieldErrors.consent}</p>}
        {submitError && (
          <p className="rounded-lg bg-maroon-600/30 px-3 py-2 text-[12px] text-maroon-100">{submitError}</p>
        )}

        <GoldButton type="submit" isLoading={isSubmitting}>
          Submit
        </GoldButton>
      </form>
    );
  }

  return (
    <div className="min-h-screen bg-forest-950 px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <BrandLogo variant="on-dark" className="mx-auto h-24 w-24" />
        <div className="mt-6 rounded-2xl border border-white/10 bg-forest-800 p-6 shadow-[0_25px_50px_-12px_rgb(0_0_0/0.4)] sm:p-7">
          {content}
        </div>
        <p className="eyebrow mt-6 text-center text-[11px] text-ink-50/30">Alcovia · Ahead of the curve</p>
      </div>
    </div>
  );
}

function Message({
  title,
  tone = 'neutral',
  children,
}: {
  title: string;
  tone?: 'neutral' | 'success';
  children: ReactNode;
}) {
  return (
    <div className="py-6 text-center">
      <span
        className={
          tone === 'success'
            ? 'mx-auto grid size-12 place-items-center rounded-full bg-gold-400 text-xl text-forest-900'
            : 'mx-auto grid size-12 place-items-center rounded-full bg-white/10 text-xl text-gold-400'
        }
        aria-hidden="true"
      >
        {tone === 'success' ? '✓' : '!'}
      </span>
      <h1 className="mt-4 text-lg font-semibold text-ink-50">{title}</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-50/65">{children}</p>
    </div>
  );
}
