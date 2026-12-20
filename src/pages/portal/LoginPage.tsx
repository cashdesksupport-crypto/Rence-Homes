import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Mail, ShieldCheck, KeyRound } from 'lucide-react';
import { Button, Field, Input } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { googleMode, renderGoogleButton, signInWithGoogleSupabase } from '../../lib/googleAuth';
import { clearFailures, lockSecondsRemaining, recordFailure } from '../../lib/loginGuard';
import { isValidEmail, isValidPhone } from '../../lib/format';
import {
  requestEmailCode,
  requestPasswordReset,
} from '../../lib/supabase';

type Mode = 'signin' | 'email-code' | 'reset' | 'signup';

export default function LoginPage() {
  const { signIn, signInWithEmailCode, resetPassword, activateAccount, user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reason = (location.state as { reason?: string } | null)?.reason;

  const [mode, setMode] = useState<Mode>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [needsSetupPrompt, setNeedsSetupPrompt] = useState(false);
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

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setCodeSent(false);
    setCode('');
    setNeedsSetupPrompt(false);
  };

  const submitPasswordOrSignup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setNeedsSetupPrompt(false);
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError(mode === 'signup' ? 'Enter your invited staff email address.' : 'Enter your email address or phone number.');
      return;
    }
    if (mode === 'signup') {
      if (!isValidEmail(trimmed)) {
        setError('Enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Choose a password of at least 8 characters.');
        return;
      }
      if (codeSent && !/^\d{6}$/.test(code.trim())) {
        setError('Enter the 6-digit verification code sent to your email.');
        return;
      }
    } else {
      if (!isValidEmail(trimmed) && !isValidPhone(trimmed)) {
        setError('Enter a valid email address or phone number.');
        return;
      }
      if (!password) {
        setError('Enter your password.');
        return;
      }
    }
    const remaining = lockSecondsRemaining();
    if (remaining > 0) {
      setLockedFor(remaining);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await activateAccount(trimmed, password, codeSent ? code.trim() : undefined);
        if (res.error) {
          setError(res.error);
          return;
        }
        if (res.needsCode) {
          setCodeSent(true);
          setNotice(res.message || 'Check your email for the 6-digit verification code.');
          return;
        }
        clearFailures();
        navigate('/portal', { replace: true });
        return;
      }
      const res = await signIn(trimmed, password);
      if (res.error) {
        if (res.code === 'NEEDS_PASSWORD_SETUP') {
          setNeedsSetupPrompt(true);
          setError(res.error);
          return;
        }
        const seconds = recordFailure();
        if (seconds) {
          setLockedFor(seconds);
          setError(`Too many incorrect attempts. Login is locked for ${seconds} seconds.`);
        } else {
          setError(res.error);
        }
        return;
      }
      clearFailures();
      navigate('/portal', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const submitEmailCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = identifier.trim();
    if (!trimmed || (!isValidEmail(trimmed) && !isValidPhone(trimmed))) {
      setError('Enter your registered email address or phone number.');
      return;
    }
    setBusy(true);
    try {
      if (!codeSent) {
        const res = await requestEmailCode(trimmed);
        if (res.error) {
          setError(res.error);
          return;
        }
        setCodeSent(true);
        setNotice(res.message || 'Check your inbox for a 6-digit verification code.');
        return;
      }
      if (!/^\d{6}$/.test(code.trim())) {
        setError('Enter the 6-digit code sent to your email.');
        return;
      }
      const err = await signInWithEmailCode(trimmed, code);
      if (err) {
        setError(err);
        return;
      }
      clearFailures();
      navigate('/portal', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const submitPasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = identifier.trim();
    if (!trimmed || (!isValidEmail(trimmed) && !isValidPhone(trimmed))) {
      setError('Enter your registered email address or phone number.');
      return;
    }
    setBusy(true);
    try {
      if (!codeSent) {
        const res = await requestPasswordReset(trimmed);
        if (res.error) {
          setError(res.error);
          return;
        }
        setCodeSent(true);
        setNotice(res.message || 'Check your inbox for a 6-digit reset code.');
        return;
      }
      if (!/^\d{6}$/.test(code.trim())) {
        setError('Enter the 6-digit reset code.');
        return;
      }
      if (newPassword.length < 8) {
        setError('Choose a new password of at least 8 characters.');
        return;
      }
      const err = await resetPassword(trimmed, code, newPassword);
      if (err) {
        setError(err);
        return;
      }
      clearFailures();
      navigate('/portal', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    const res = await signInWithGoogleSupabase();
    if (res.error) setError(res.error);
  };

  const googleButtonRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (googleMode !== 'gis' || mode === 'reset' || !googleButtonRef.current) return;
    renderGoogleButton(googleButtonRef.current, (result) => {
      if (result.error) {
        setError(result.error);
        return;
      }
      clearFailures();
      navigate('/portal', { replace: true });
    }).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Google sign-in failed to load.'));
  }, [mode, navigate]);

  const heading =
    mode === 'signin'
      ? 'Sign in to your dashboard'
      : mode === 'email-code'
        ? 'Sign in with email code'
        : mode === 'reset'
          ? 'Reset your password'
          : 'Create a staff account';

  const subtitle =
    mode === 'signin'
      ? 'Sign in with your registered email address or phone number (+254 7XX or 07XX).'
      : mode === 'email-code'
        ? 'Receive a one-time 6-digit verification code via Resend to your registered staff email.'
        : mode === 'reset'
          ? 'Verify ownership of your staff account with a 6-digit code and set a new password.'
          : 'Set a password for the email your Administrator or Dev invited.';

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
          <h1 className="mt-2 text-2xl font-bold text-ink">{heading}</h1>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>

          {(mode === 'signin' || mode === 'email-code') && (
            <div className="mt-4 inline-grid w-full grid-cols-2 rounded-lg border border-line bg-mist p-1">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${mode === 'signin' ? 'bg-white text-ink shadow-xs' : 'text-ink-muted hover:text-ink'}`}
              >
                <KeyRound className="h-3.5 w-3.5" /> Password
              </button>
              <button
                type="button"
                onClick={() => switchMode('email-code')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${mode === 'email-code' ? 'bg-white text-ink shadow-xs' : 'text-ink-muted hover:text-ink'}`}
              >
                <Mail className="h-3.5 w-3.5" /> Email code
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 rounded-lg bg-danger/5 px-3 py-2.5 text-sm text-danger ring-1 ring-danger/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {needsSetupPrompt && (
                <div className="mt-2 flex flex-wrap gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-navy ring-1 ring-line hover:bg-mist"
                  >
                    Create account
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('email-code')}
                    className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-navy ring-1 ring-line hover:bg-mist"
                  >
                    Use Email code
                  </button>
                </div>
              )}
            </div>
          )}
          {notice && (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-lg bg-brand-green/5 px-3 py-2.5 text-sm text-brand-green ring-1 ring-brand-green/20">
              <Info className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}
          {lockedFor > 0 && (
            <div role="alert" className="mt-4 flex items-center justify-between gap-2 rounded-lg bg-brand-amber/10 px-3 py-2.5 text-sm font-semibold text-amber-700 ring-1 ring-brand-amber/30">
              <span>Login is temporarily locked. Try again in {lockedFor} seconds.</span>
              <button
                type="button"
                onClick={() => { clearFailures(); setLockedFor(0); setError(null); }}
                className="shrink-0 rounded bg-white px-2 py-1 text-xs font-semibold text-ink ring-1 ring-line hover:bg-mist"
              >
                Reset lock
              </button>
            </div>
          )}

          {(mode === 'signin' || mode === 'signup') && (
            <form onSubmit={submitPasswordOrSignup} className="mt-5 space-y-3.5" noValidate>
              <Field label={mode === 'signin' ? 'Email or phone number' : 'Invited staff email'} required htmlFor="login-email">
                <Input
                  id="login-email"
                  type={mode === 'signin' ? 'text' : 'email'}
                  autoComplete={mode === 'signin' ? 'username' : 'email'}
                  value={identifier}
                  disabled={mode === 'signup' && codeSent}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={mode === 'signin' ? 'email@domain.com or +254 700 288825' : 'you@domain.com'}
                />
              </Field>
              <Field
                label={mode === 'signup' ? 'Choose a password' : 'Password'}
                required
                htmlFor="login-password"
                help={mode === 'signup' ? 'At least 8 characters.' : undefined}
              >
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
              {mode === 'signup' && codeSent && (
                <Field label="6-digit verification code" required htmlFor="signup-code">
                  <Input
                    id="signup-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="font-mono tracking-[0.25em]"
                  />
                </Field>
              )}
              {mode === 'signin' && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => switchMode('reset')} className="text-xs font-semibold text-navy hover:underline">
                    Forgot password?
                  </button>
                </div>
              )}
              <Button type="submit" full size="lg" loading={busy} disabled={lockedFor > 0}>
                {mode === 'signin' ? 'Sign in' : codeSent ? 'Verify & activate account' : 'Create account'}
              </Button>
            </form>
          )}

          {mode === 'email-code' && (
            <form onSubmit={submitEmailCode} className="mt-5 space-y-3.5" noValidate>
              <Field label="Registered staff email or phone" required htmlFor="otp-email">
                <Input
                  id="otp-email"
                  type="text"
                  autoComplete="email"
                  value={identifier}
                  disabled={codeSent}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="rencehomesltd@gmail.com or 0700288825"
                />
              </Field>
              {codeSent && (
                <Field label="6-digit verification code" required htmlFor="otp-code">
                  <Input
                    id="otp-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="font-mono tracking-[0.25em]"
                  />
                </Field>
              )}
              <Button type="submit" full size="lg" loading={busy}>
                {codeSent ? 'Verify code & sign in' : 'Send sign-in code'}
              </Button>
              {codeSent && (
                <button
                  type="button"
                  onClick={() => { setCodeSent(false); setCode(''); setError(null); setNotice(null); }}
                  className="block w-full text-center text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Use another email or resend code
                </button>
              )}
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={submitPasswordReset} className="mt-5 space-y-3.5" noValidate>
              <Field label="Registered staff email or phone" required htmlFor="reset-email">
                <Input
                  id="reset-email"
                  type="text"
                  autoComplete="email"
                  value={identifier}
                  disabled={codeSent}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="rencehomesltd@gmail.com or 0700288825"
                />
              </Field>
              {codeSent && (
                <>
                  <Field label="6-digit reset code" required htmlFor="reset-code">
                    <Input
                      id="reset-code"
                      inputMode="numeric"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="font-mono tracking-[0.25em]"
                    />
                  </Field>
                  <Field label="New password" required htmlFor="reset-pw" help="At least 8 characters.">
                    <Input
                      id="reset-pw"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </Field>
                </>
              )}
              <Button type="submit" full size="lg" loading={busy}>
                {codeSent ? 'Confirm new password' : 'Send reset code'}
              </Button>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="block w-full text-center text-xs font-semibold text-ink-muted hover:text-ink"
              >
                ← Back to password sign-in
              </button>
            </form>
          )}

          {mode !== 'reset' && googleMode !== 'off' && (
            <>
              <div className="my-4 flex items-center gap-3 text-xs text-ink-muted">
                <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
              </div>
              {googleMode === 'gis' ? (
                <div ref={googleButtonRef} className="flex justify-center" />
              ) : (
              <Button variant="secondary" full onClick={handleGoogleSignIn}>
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.5 17.7 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
                  <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
                  <path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.6-5.9c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-4-13.5-9.6l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
                </svg>
                Sign in with Google
              </Button>
              )}
            </>
          )}

          <p className="mt-4 text-center text-sm text-ink-muted">
            {mode === 'signup' ? 'Already have an account?' : 'Invited without a password yet?'}{' '}
            <button
              type="button"
              className="font-semibold text-navy hover:underline"
              onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
            >
              {mode === 'signup' ? 'Sign in' : 'Create account'}
            </button>
          </p>
        </div>
        <p className="mt-5 text-center text-xs text-white/70">
          <Link to="/" className="hover:text-white">← Back to the public website</Link>
        </p>
      </div>
    </div>
  );
}
