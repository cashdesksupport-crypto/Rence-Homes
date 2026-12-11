import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase, { activateInvitedAccount, confirmPasswordReset, verifyEmailCode } from '../lib/supabase';
import { get, setAuthToken } from '../lib/api';
import type { Role, StaffProfile } from '../lib/types';

export interface SignInResult {
  error: string | null;
  code?: string;
}

export interface ActivateResult {
  error: string | null;
  needsCode?: boolean;
  message?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: StaffProfile | null;
  role: Role | null;
  loading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signInWithEmailCode: (email: string, code: string) => Promise<string | null>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<string | null>;
  activateAccount: (email: string, password: string, code?: string) => Promise<ActivateResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  role: null,
  loading: true,
  profileError: null,
  signIn: async () => ({ error: null }),
  signInWithEmailCode: async () => null,
  resetPassword: async () => null,
  activateAccount: async () => ({ error: null }),
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const inflightRef = useRef<{ token: string; promise: Promise<string | null> } | null>(null);

  const applySession = useCallback(async (session: Session | null): Promise<string | null> => {
    const token = session?.access_token ?? null;
    if (!token || !session) {
      inflightRef.current = null;
      setAuthToken(null);
      setUser(null);
      setProfile(null);
      setProfileError(null);
      return null;
    }

    if (inflightRef.current?.token === token) {
      return inflightRef.current.promise;
    }

    const work = (async (): Promise<string | null> => {
      setAuthToken(token);
      try {
        const me = await get<{ user?: { id: string; email: string }; profile: StaffProfile }>('/me');
        const resolvedUser =
          session.user ||
          (me.user ? ({ id: me.user.id, email: me.user.email } as unknown as User) : ({ id: me.profile.auth_user_id || String(me.profile.id), email: me.profile.email } as unknown as User));
        setUser(resolvedUser);
        setProfile(me.profile);
        setProfileError(null);
        return null;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not load your staff profile.';
        setProfile(null);
        setProfileError(message);
        setAuthToken(null);
        setUser(null);
        await supabase.auth.signOut().catch(() => {});
        return message;
      } finally {
        if (inflightRef.current?.token === token) {
          inflightRef.current = null;
        }
      }
    })();

    inflightRef.current = { token, promise: work };
    return work;
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await applySession(data.session);
  }, [applySession]);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) return applySession(data.session);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [applySession]);

  const signIn = useCallback(async (identifier: string, password: string): Promise<SignInResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: identifier.trim(), password });
    if (error) {
      const code = (error as { code?: string }).code;
      if (error.message.toLowerCase().includes('invalid login credentials')) {
        return { error: 'Incorrect email/phone or password.' };
      }
      if (error.message.toLowerCase().includes('email not confirmed')) {
        return { error: 'Please confirm your email address before signing in.' };
      }
      return { error: error.message, code };
    }
    if (!data.session?.access_token) return { error: 'Sign-in did not complete. Please try again.' };
    const err = await applySession(data.session);
    return { error: err };
  }, [applySession]);

  const signInWithEmailCode = useCallback(async (email: string, code: string) => {
    const res = await verifyEmailCode(email, code);
    if (res.error || !res.session?.access_token) {
      return res.error || 'Could not verify code.';
    }
    return applySession(res.session as unknown as Session);
  }, [applySession]);

  const resetPassword = useCallback(async (email: string, code: string, newPassword: string) => {
    const res = await confirmPasswordReset(email, code, newPassword);
    if (res.error || !res.session?.access_token) {
      return res.error || 'Could not reset password.';
    }
    return applySession(res.session as unknown as Session);
  }, [applySession]);

  const activateAccount = useCallback(async (email: string, password: string, code?: string): Promise<ActivateResult> => {
    const res = await activateInvitedAccount(email, password, code);
    if (res.error) return { error: res.error };
    if (res.needsCode) return { error: null, needsCode: true, message: res.message };
    if (!res.session?.access_token) return { error: 'Account activation did not complete.' };
    const err = await applySession(res.session as unknown as Session);
    return { error: err, message: res.message };
  }, [applySession]);

  const signOut = useCallback(async () => {
    inflightRef.current = null;
    await supabase.auth.signOut();
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role: profile?.status === 'active' ? profile.role : null,
        loading,
        profileError,
        signIn,
        signInWithEmailCode,
        resetPassword,
        activateAccount,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
