import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const hasRemoteSupabase = Boolean(supabaseUrl && supabaseAnonKey);

const STORAGE_KEY = 'rence_local_session';

interface LocalSession {
  access_token: string;
  refresh_token: string;
  user: { id: string; email: string } | null;
}

type AuthListener = (event: string, session: LocalSession | null) => void;
const listeners = new Set<AuthListener>();

function readStoredSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LocalSession) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: LocalSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
  for (const cb of listeners) {
    try {
      cb(session ? 'SIGNED_IN' : 'SIGNED_OUT', session);
    } catch {
      // ignore listener errors
    }
  }
}

const localAuth = {
  async getSession() {
    return { data: { session: readStoredSession() }, error: null };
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
    const res = await fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email, email, password }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { data: { user: null, session: null }, error: { message: payload?.error || 'Invalid login credentials' } };
    }
    writeStoredSession(payload.session);
    return { data: { user: payload.user, session: payload.session }, error: null };
  },
  async signUp({ email, password }: { email: string; password: string }) {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { data: { user: null, session: null }, error: { message: payload?.error || 'Could not create account.' } };
    }
    writeStoredSession(payload.session);
    return { data: { user: payload.user, session: payload.session }, error: null };
  },
  async setSession({ access_token, refresh_token }: { access_token: string; refresh_token: string }) {
    const session = { access_token, refresh_token, user: null };
    writeStoredSession(session);
    return { data: { session }, error: null };
  },
  async signOut() {
    writeStoredSession(null);
    return { error: null };
  },
};

const supabase = hasRemoteSupabase
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : ({ auth: localAuth } as unknown as ReturnType<typeof createClient>);

export default supabase;
