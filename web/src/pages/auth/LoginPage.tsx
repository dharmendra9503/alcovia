import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../../auth/AuthProvider.tsx';
import { Alert, Button, TextField } from '../../components/ui/index.ts';

/** Staff login for the admin panel. */
export default function LoginPage() {
  const { staff, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const goTo = (location.state as { from?: string } | null)?.from ?? '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (staff) return <Navigate to={goTo} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate(goTo, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-white/10 font-bold">A</span>
          <span className="font-semibold">Alcovia</span>
        </div>
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">Every student, onboarded. No chasing.</h2>
          <p className="mt-3 max-w-md text-brand-200">
            Payment to first lesson on autopilot — reminders that respect quiet hours, fallbacks when a channel fails,
            and a clear list of who needs a human.
          </p>
        </div>
        <p className="text-sm text-brand-200">Onboarding Engine · Staff panel</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5" noValidate>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
            <p className="mt-1 text-sm text-slate-500">Use your Alcovia staff account.</p>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            autoFocus
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
          />
          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Sign in
          </Button>
          <p className="text-center text-xs text-slate-400">Demo accounts are listed in the README.</p>
        </form>
      </div>
    </div>
  );
}
