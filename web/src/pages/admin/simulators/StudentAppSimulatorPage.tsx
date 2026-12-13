import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import type {
  OnboardingState,
  StudentAppLoginResponse,
  StudentListItem,
  StudentListResponse,
} from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { BrandLogo } from '../../../components/BrandLogo.tsx';
import { DarkTextField } from '../../../components/onboard/DarkTextField.tsx';
import { GoldButton } from '../../../components/onboard/GoldButton.tsx';
import { StageBadge } from '../../../components/StageBadge.tsx';
import { OnboardingQuestionScreen } from '../../../components/student-app/OnboardingQuestionScreen.tsx';
import { Badge, Card, EmptyState, Highlight, PageHeader } from '../../../components/ui/index.ts';

const DEMO_OTP = '123456';

/**
 * Test mode: stands in for the Alcovia Android app. It calls the same API the
 * real app would (POST /api/student-app/login); the first login moves the
 * student to in-app onboarding. Phase 5 adds the onboarding questions here.
 */
export default function StudentAppSimulatorPage() {
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(DEMO_OTP);
  const [session, setSession] = useState<StudentAppLoginResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // After login (and after each answer) the app asks the server what to show.
  useEffect(() => {
    if (!session) return setOnboarding(null);
    api
      .get<OnboardingState>('/student-app/onboarding', { bearerToken: session.token })
      .then(setOnboarding)
      .catch(() => setOnboarding(null));
  }, [session]);

  async function answer(questionKey: string, value: string | number | string[]) {
    if (!session) return;
    setIsSaving(true);
    setAnswerError(null);
    try {
      setOnboarding(
        await api.post<OnboardingState>(
          '/student-app/onboarding/answers',
          { questionKey, value },
          { bearerToken: session.token }
        )
      );
    } catch (err) {
      setAnswerError((err as Error).message);
    } finally {
      setIsSaving(false);
    }
  }

  async function goBack(questionKey: string) {
    if (!session) return;
    setAnswerError(null);
    setOnboarding(
      await api.get<OnboardingState>(`/student-app/onboarding?focus=${encodeURIComponent(questionKey)}`, {
        bearerToken: session.token,
      })
    );
  }

  useEffect(() => {
    api
      .get<StudentListResponse>('/admin/students')
      .then(response => setStudents(response.students.filter(student => student.studentPhone)))
      .catch(() => setStudents([]));
  }, [session]);

  async function logIn(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsLoggingIn(true);
    try {
      setSession(await api.post<StudentAppLoginResponse>('/student-app/login', { phone, otp }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Demo tools · test mode"
        title={
          <span className="flex items-center gap-3">
            <span>
              Student <Highlight>app</Highlight>
            </span>
            <Badge tone="gold">Test mode</Badge>
          </span>
        }
        description="Stands in for the Alcovia Android app, using the same API. The first login proves the app is installed; then the server asks the onboarding questions one by one — the last answer makes the student Active."
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <Card
          title="Students with an app account"
          description="Created when the parent submits the form. Tap one to fill the number."
        >
          {students.length === 0 ? (
            <EmptyState title="No app accounts yet">Submit a parent form first.</EmptyState>
          ) : (
            <ul className="-mx-5 -my-4 divide-y divide-ink-100">
              {students.map(student => (
                <li key={student.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/students/${student.id}`}
                      className="text-[13px] font-semibold text-forest-800 hover:underline"
                    >
                      {student.name}
                    </Link>
                    <p className="font-mono text-[11px] text-ink-400">{student.studentPhone}</p>
                  </div>
                  <StageBadge stage={student.currentStage} />
                  <button
                    type="button"
                    onClick={() => {
                      setPhone(student.studentPhone ?? '');
                      setSession(null);
                    }}
                    className="rounded-md border border-ink-900 px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase hover:bg-ink-100"
                  >
                    Use
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* The phone */}
        <div className="mx-auto w-[360px] rounded-[2.5rem] border-[10px] border-ink-900 bg-forest-950 shadow-2xl">
          <div className="mx-auto mt-2 h-5 w-24 rounded-full bg-ink-900" />
          <div className="flex min-h-[600px] flex-col px-6 pt-6 pb-8">
            <BrandLogo variant="on-dark" className="mx-auto h-20 w-20" />
            {!session ? (
              <form onSubmit={logIn} className="mt-8 flex flex-1 flex-col gap-4" noValidate>
                <h2 className="text-lg font-semibold text-ink-50">Log in</h2>
                <DarkTextField
                  label="Mobile number"
                  type="tel"
                  value={phone}
                  onChange={event => setPhone(event.target.value)}
                  placeholder="98765 43210"
                />
                <DarkTextField
                  label="Code sent by SMS"
                  inputMode="numeric"
                  value={otp}
                  onChange={event => setOtp(event.target.value)}
                  hint={`Demo code: ${DEMO_OTP}`}
                />
                {error && <p className="rounded-lg bg-maroon-600/30 px-3 py-2 text-[12px] text-maroon-100">{error}</p>}
                <GoldButton type="submit" isLoading={isLoggingIn} className="mt-auto">
                  Log in
                </GoldButton>
              </form>
            ) : onboarding?.status === 'IN_PROGRESS' && onboarding.question ? (
              <div className="mt-6 flex flex-1 flex-col">
                {session.isFirstLogin && onboarding.progress.answered === 0 && (
                  <p className="mb-4 rounded-lg border border-gold-400/30 bg-gold-400/10 px-3 py-2 text-[11px] text-gold-300">
                    First login seen by the server — the app is installed. Welcome, {session.student.name.split(' ')[0]}
                    !
                  </p>
                )}
                <OnboardingQuestionScreen
                  state={onboarding}
                  onAnswer={(key, value) => void answer(key, value)}
                  onBack={key => void goBack(key)}
                  isSaving={isSaving}
                  error={answerError}
                />
              </div>
            ) : (
              <div className="mt-8 flex flex-1 flex-col gap-4 text-ink-50">
                <p className="eyebrow text-[10px] text-gold-400">
                  {onboarding?.status === 'COMPLETED' ? 'Onboarding complete' : 'Welcome back'}
                </p>
                <h2 className="text-2xl leading-snug font-semibold">
                  {onboarding?.status === 'COMPLETED' ? "You're all set, " : 'Hi '}
                  <span className="text-gold-400 italic">{session.student.name.split(' ')[0]}</span>
                </h2>
                {onboarding?.status === 'COMPLETED' ? (
                  <ul className="space-y-2">
                    {onboarding.answered.map(item => (
                      <li key={item.key} className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                        <p className="text-[10px] text-ink-50/50">{item.text}</p>
                        <p className="text-[12px] font-medium">
                          {Array.isArray(item.answer) ? item.answer.join(', ') : item.answer}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12px] text-ink-50/60">Onboarding questions open after the first login.</p>
                )}
                <button
                  type="button"
                  onClick={() => setSession(null)}
                  className="mt-auto text-[12px] text-ink-50/50 hover:text-gold-400"
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
