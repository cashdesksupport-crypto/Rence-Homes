import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, Info, ShieldCheck } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { Button, Field, Input } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { signInWithGoogle } from '../../lib/googleAuth';
import { clearFailures, lockSecondsRemaining, recordFailure } from '../../lib/loginGuard';
import { isValidEmail, isValidPhone } from '../../lib/format';

export default function LoginPage() {
  const { signIn, signUp, user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reason = (location.state as { reason?: string } | null)?.reason;
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(reason ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockedFor, setLockedFor] = useState(lockSecondsRemaining());

  useEffect(() => {
    if (lockedFor <= 0) return;
    const t = window.setInterval(() => setLockedFor(lockSecondsRemaining()), 1000);
    return () => window.clearInterval(t);
  }, [lockedFor]);

  useEffect(() => {
    document.title = 'Staff sign in · Rence Homes';
  }, []);

  useEffect(() => {
    if (user && profile) navigate('/portal', { replace: true });
  }, [user, profile, navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setError(mode === 'signup' ? 'Enter a valid email address.' : 'Enter your email address or phone number.');
      return;
    }
    if (mode === 'signup') {
      if (!isValidEmail(trimmed)) {
        setError('Enter a valid email address.');
        return;
      }
    } else if (!isValidEmail(trimmed) && !isValidPhone(trimmed)) {
      setError('Enter a valid email address or phone number.');
      return;
    }
    if (password.length < 8) {
      setError(mode === 'signup' ? 'Choose a password of at least 8 characters.' : 'Enter your password.');
      return;
    }
    const remaining = lockSecondsRemaining();
    if (remaining > 0) {
      setLockedFor(remaining);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const err = await signUp(email, password);
        if (err) {
          setError(err);
          return;
        }
        const { data } = await (await import('../../lib/supabase')).default.auth.getSession();
        if (data.session) {
          navigate('/portal', { replace: true });
        } else {
          setNotice('Account created. Check your email for a confirmation link, then sign in here. Your staff profile will be linked automatically.');
          setMode('signin');
        }
        return;
      }
      const err = await signIn(email, password);
      if (err) {
        const seconds = recordFailure();
        if (seconds) {
          setLockedFor(seconds);
          setError(`Too many incorrect attempts. Login is locked for ${seconds} seconds.`);
        } else {
          setError(err);
        }
        return;
      }
      clearFailures();
      navigate('/portal', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const fill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setMode('signin');
    setError(null);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-navy px-4 py-10">
      <img src="/images/hero-savanna.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-40" />
      <div className="hero-overlay absolute inset-0" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <span className="rounded-full bg-white p-1 shadow-float">
            <img src="/brand/rence-logo.jpg" alt="Rence Homes Limited" width={64} height={64} className="h-16 w-16 rounded-full" />
          </span>
          <p className="mt-3 font-display text-xl font-bold tracking-wide">RENCE HOMES</p>
          <p className="text-sm text-white/75">Staff portal · Real Estate Redefined.</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-float sm:p-8">
          <div className="flex items-center gap-2 text-brand-green">
            <ShieldCheck className="h-5 w-5" />
            <p className="text-xs font-semibold uppercase tracking-widest">Secure staff access</p>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-ink">{mode === 'signin' ? 'Sign in to your dashboard' : 'Create a staff account'}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {mode === 'signin'
              ? 'Use the email or phone number an Administrator added to the team. Agents see only their own clients, listings and bookings.'
              : 'Sign up with the email your Administrator invited. Your account is linked to your staff profile on first sign-in.'}
          </p>

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-danger/5 px-3 py-2.5 text-sm text-danger ring-1 ring-danger/20">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          {notice && (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-lg bg-brand-green/5 px-3 py-2.5 text-sm text-brand-green ring-1 ring-brand-green/20">
              <Info className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}
          {lockedFor > 0 && (
            <div role="alert" className="mt-4 rounded-lg bg-brand-amber/10 px-3 py-2.5 text-sm font-semibold text-amber-700 ring-1 ring-brand-amber/30">
              Login is temporarily locked. Try again in {lockedFor} seconds.
            </div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
            <Field label={mode === 'signin' ? 'Email or phone number' : 'Email'} required htmlFor="login-email">
              <Input
                id="login-email"
                type={mode === 'signin' ? 'text' : 'email'}
                autoComplete={mode === 'signin' ? 'username' : 'email'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'signin' ? 'you@rencehomes.co.ke or 07XX XXX XXX' : 'you@rencehomes.co.ke'}
              />
            </Field>
            <Field label="Password" required htmlFor="login-password">
              <div className="relative">
                <Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-ink">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <Button type="submit" full size="lg" loading={busy} disabled={lockedFor > 0}>
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-ink-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <Button variant="secondary" full onClick={() => signInWithGoogle('Rence Homes Staff Portal')}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.5 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
              <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
              <path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.6-5.9c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-4-13.5-9.6l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Sign in with Google
          </Button>

          <p className="mt-4 text-center text-sm text-ink-muted">
            {mode === 'signin' ? 'Invited but no password yet?' : 'Already have an account?'}{' '}
            <button type="button" className="font-semibold text-navy hover:underline" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); setNotice(null); }}>
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>

          <details className="mt-5 rounded-xl border border-line bg-mist/60 p-3 text-sm">
            <summary className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
              <KeyRound className="h-4 w-4 text-ink-muted" /> Demo access (for review only)
            </summary>
            <div className="mt-3 space-y-2 text-xs text-ink-muted">
              <p>These sample accounts exist in this deployment. Change or remove them before going live.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => fill('admin@rencehomes.co.ke', 'RenceAdmin2026!')} className="rounded-lg bg-white px-3 py-2 text-left ring-1 ring-line hover:ring-navy">Admin (sees everything)</button>
                <button type="button" onClick={() => fill('jane.njeri@rencehomes.co.ke', 'AgentJane2026!')} className="rounded-lg bg-white px-3 py-2 text-left ring-1 ring-line hover:ring-navy">Agent Jane (own records)</button>
                <button type="button" onClick={() => fill('peter.mwangi@rencehomes.co.ke', 'AgentPeter2026!')} className="rounded-lg bg-white px-3 py-2 text-left ring-1 ring-line hover:ring-navy">Agent Peter (own records)</button>
                <button type="button" onClick={() => fill('accounts@rencehomes.co.ke', 'Accounts2026!')} className="rounded-lg bg-white px-3 py-2 text-left ring-1 ring-line hover:ring-navy">Accountant (payments)</button>
              </div>
            </div>
          </details>
        </div>
        <p className="mt-5 text-center text-xs text-white/70">
          <Link to="/" className="hover:text-white">← Back to the public website</Link>
        </p>
      </div>
    </div>
  );
}
