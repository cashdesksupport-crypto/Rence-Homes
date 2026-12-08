import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { get, setAuthToken } from '../lib/api';
import type { Role, StaffProfile } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: StaffProfile | null;
  role: Role | null;
  loading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  role: null,
  loading: true,
  profileError: null,
  signIn: async () => null,
  signUp: async () => null,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const applySession = useCallback(async (session: Session | null) => {
    setAuthToken(session?.access_token ?? null);
    setUser(session?.user ?? null);
    if (!session) {
      setProfile(null);
      setProfileError(null);
      return;
    }
    try {
      const me = await get<{ profile: StaffProfile }>('/me');
      setProfile(me.profile);
      setProfileError(null);
    } catch (err) {
      setProfile(null);
      setProfileError(err instanceof Error ? err.message : 'Could not load your staff profile.');
      setAuthToken(null);
      setUser(null);
      await supabase.auth.signOut().catch(() => {});
    }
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

  const signIn = useCallback(async (identifier: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: identifier.trim(), password });
    if (error) {
      if (error.message.toLowerCase().includes('invalid login credentials')) return 'Incorrect email/phone or password.';
      if (error.message.toLowerCase().includes('email not confirmed')) return 'Please confirm your email address before signing in.';
      return error.message;
    }
    if (!data.session?.access_token) return 'Sign-in did not complete. Please try again.';
    await applySession(data.session);
    return null;
  }, [applySession]);

  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return error.message;
    if (data.session) await applySession(data.session);
    return null;
  }, [applySession]);

  const signOut = useCallback(async () => {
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
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
