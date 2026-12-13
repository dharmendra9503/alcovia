import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import type { StudentAppLoginResponse, StudentListItem, StudentListResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { BrandLogo } from '../../../components/BrandLogo.tsx';
import { DarkTextField } from '../../../components/onboard/DarkTextField.tsx';
import { GoldButton } from '../../../components/onboard/GoldButton.tsx';
import { StageBadge } from '../../../components/StageBadge.tsx';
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
        description="Stands in for the Alcovia Android app, using the same API. The first login proves the app is installed and moves the student to in-app onboarding."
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
            ) : (
              <div className="mt-8 flex flex-1 flex-col gap-4 text-ink-50">
                <p className="eyebrow text-[10px] text-gold-400">
                  {session.isFirstLogin ? 'First login' : 'Welcome back'}
                </p>
                <h2 className="text-2xl leading-snug font-semibold">
                  Hi <span className="text-gold-400 italic">{session.student.name.split(' ')[0]}</span>
                </h2>
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-[12px] leading-relaxed text-ink-50/75">
                  {session.isFirstLogin
                    ? 'The server saw your first login: the app is installed. You are now in onboarding.'
                    : 'You are logged in.'}
                  <div className="mt-3">
                    <StageBadge stage={session.student.currentStage} />
                  </div>
                </div>
                <p className="text-[12px] text-ink-50/50">Your onboarding questions will appear here (Phase 5).</p>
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
