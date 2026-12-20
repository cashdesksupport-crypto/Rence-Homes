import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const hasRemoteSupabase = Boolean(supabaseUrl && supabaseAnonKey);

export interface LocalSession {
  access_token: string;
  refresh_token: string;
  user: { id: string; email: string } | null;
}

type AuthListener = (event: string, session: LocalSession | null) => void;
const listeners = new Set<AuthListener>();

let memorySession: LocalSession | null = null;
let sessionChecked = false;

function setMemorySession(session: LocalSession | null, notify = true) {
  memorySession = session;
  sessionChecked = true;
  if (!notify) return;
  for (const cb of listeners) {
    try {
      cb(session ? 'SIGNED_IN' : 'SIGNED_OUT', session);
    } catch {
      // ignore listener errors
    }
  }
}

export async function requestEmailCode(identifier: string): Promise<{ ok?: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/email-code/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier: identifier.trim(), email: identifier.trim() }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) return { error: payload?.error || 'Could not send email sign-in code.' };
    return { ok: true, message: payload?.message };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export async function verifyEmailCode(identifier: string, code: string): Promise<{ session?: LocalSession; error?: string }> {
  try {
    const res = await fetch('/api/auth/email-code/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier: identifier.trim(), email: identifier.trim(), code: code.trim() }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.session?.access_token) {
      return { error: payload?.error || 'Could not verify code.' };
    }
    setMemorySession(payload.session);
    return { session: payload.session };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export async function requestPasswordReset(identifier: string): Promise<{ ok?: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier: identifier.trim(), email: identifier.trim() }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) return { error: payload?.error || 'Could not send reset code.' };
    return { ok: true, message: payload?.message };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export async function confirmPasswordReset(
  identifier: string,
  code: string,
  newPassword: string,
): Promise<{ session?: LocalSession; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier: identifier.trim(), email: identifier.trim(), code: code.trim(), newPassword }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.session?.access_token) {
      return { error: payload?.error || 'Could not reset password.' };
    }
    setMemorySession(payload.session);
    return { session: payload.session, message: payload.message };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export async function activateInvitedAccount(
  email: string,
  password: string,
  code?: string,
): Promise<{ session?: LocalSession; needsCode?: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: email.trim(), password, ...(code ? { code: code.trim() } : {}) }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: payload?.error || 'Could not create account.' };
    }
    if (payload?.needsCode) {
      return { needsCode: true, message: payload?.message };
    }
    if (payload?.session?.access_token) {
      setMemorySession(payload.session);
      return { session: payload.session, message: payload?.message };
    }
    return { error: 'Account activation did not return a session.' };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export async function signInWithGoogleCredential(credential: string): Promise<{ session?: LocalSession; error?: string }> {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ credential }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.session?.access_token) {
      return { error: payload?.error || 'Google sign-in failed.' };
    }
    setMemorySession(payload.session);
    return { session: payload.session };
  } catch {
    return { error: 'Could not reach the sign-in server.' };
  }
}

export { hasRemoteSupabase };

const localAuth = {
  async getSession() {
    if (memorySession) {
      sessionChecked = true;
      return { data: { session: memorySession }, error: null };
    }
    if (sessionChecked) {
      return { data: { session: null }, error: null };
    }
    try {
      const res = await fetch('/api/auth/session', { credentials: 'include' });
      const payload = await res.json().catch(() => ({ session: null }));
      memorySession = payload?.session?.access_token ? (payload.session as LocalSession) : null;
    } catch {
      memorySession = null;
    }
    sessionChecked = true;
    return { data: { session: memorySession }, error: null };
  },
  onAuthStateChange(cb: AuthListener) {
    listeners.add(cb);
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners.delete(cb);
          },
        },
      },
    };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    let res: Response;
    try {
      res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: email, email, password }),
      });
    } catch {
      return { data: { user: null, session: null }, error: { message: 'Could not reach the sign-in server. Please try again.' } };
    }
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        payload?.error ||
        (res.status === 401 || res.status === 403 ? 'Incorrect email/phone or password.' : `Sign-in server error (${res.status}). Please retry.`);
      return { data: { user: null, session: null }, error: { message: msg, code: payload?.code } };
    }
    if (!payload?.session?.access_token) {
      return { data: { user: null, session: null }, error: { message: 'Sign-in response did not include a session.' } };
    }
    setMemorySession(payload.session);
    return { data: { user: payload.user, session: payload.session }, error: null };
  },
  async signUp({ email, password }: { email: string; password: string }) {
    const res = await activateInvitedAccount(email, password);
    if (res.error || !res.session) {
      return { data: { user: null, session: null }, error: { message: res.error || res.message || 'Could not create account.' } };
    }
    return { data: { user: res.session.user, session: res.session }, error: null };
  },
  async setSession({ access_token, refresh_token }: { access_token: string; refresh_token: string }) {
    const session = { access_token, refresh_token, user: null };
    setMemorySession(session);
    return { data: { session }, error: null };
  },
  async signOut() {
    setMemorySession(null);
    await fetch('/api/auth/signout', { method: 'POST', credentials: 'include' }).catch(() => {});
    return { error: null };
  },
};

const supabase = hasRemoteSupabase
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : ({ auth: localAuth } as unknown as ReturnType<typeof createClient>);

export default supabase;
