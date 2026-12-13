import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../../auth/AuthProvider.tsx';
import { BrandLogo } from '../../components/BrandLogo.tsx';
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
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-forest-900 p-14 text-ink-50 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -top-24 -right-24 size-96 rounded-full bg-gold-400/10 blur-3xl" />
        <BrandLogo variant="on-dark" className="h-32 w-32" />
        <div className="relative">
          <p className="eyebrow text-gold-400">Staff panel</p>
          <h2 className="mt-4 text-4xl leading-tight font-semibold tracking-tight">
            Every student, <span className="text-gold-400 italic">onboarded.</span>
            <br />
            No chasing.
          </h2>
          <p className="mt-5 max-w-md text-[13px] leading-relaxed text-cream/80">
            Payment to first lesson on autopilot — reminders that respect quiet hours, fallbacks when a channel fails,
            and a clear list of who needs a human.
          </p>
        </div>
        <p className="eyebrow text-[11px] text-ink-50/40">Ahead of the curve</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6" noValidate>
          <BrandLogo variant="on-light" className="mx-auto h-28 w-28 lg:hidden" />
          <div>
            <p className="eyebrow text-ink-500">Welcome back</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-900">Sign in</h1>
            <p className="mt-1 text-xs text-ink-500">Use your Alcovia staff account.</p>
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
          <p className="text-center text-[11px] text-ink-400">Demo accounts are listed in the README.</p>
        </form>
      </div>
    </div>
  );
}
