import supabase, { hasRemoteSupabase, signInWithGoogleCredential } from './supabase';

/**
 * Google sign-in.
 * - With Supabase configured: Supabase's Google provider (enable it in Supabase → Authentication → Providers,
 *   and add <site>/portal to the redirect URLs). The backend matches the Google email to a staff record.
 * - With the local store: Google Identity Services issues an ID token, which /api/auth/google verifies
 *   (VITE_GOOGLE_CLIENT_ID in the frontend, GOOGLE_CLIENT_ID on the server, same value).
 */

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

export const googleMode: 'supabase' | 'gis' | 'off' = hasRemoteSupabase ? 'supabase' : clientId ? 'gis' : 'off';

export async function signInWithGoogleSupabase(): Promise<{ error?: string }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/portal`, queryParams: { prompt: 'select_account' } },
  });
  return error ? { error: error.message } : {};
}

interface GoogleIdApi {
  initialize(opts: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; auto_select?: boolean }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } };
  }
}

let gisPromise: Promise<GoogleIdApi> | null = null;
function loadGis(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in failed to load.')));
    script.onerror = () => {
      gisPromise = null;
      reject(new Error('Could not load Google sign-in. Check your connection.'));
    };
    document.head.appendChild(script);
  });
  return gisPromise;
}

/** Renders the official Google button into `el` (local-store mode). */
export async function renderGoogleButton(
  el: HTMLElement,
  onDone: (result: { error?: string }) => void,
): Promise<void> {
  if (!clientId) return;
  const gis = await loadGis();
  gis.initialize({
    client_id: clientId,
    callback: async (r) => {
      if (!r.credential) return onDone({ error: 'Google sign-in was cancelled.' });
      const res = await signInWithGoogleCredential(r.credential);
      onDone(res.error ? { error: res.error } : {});
    },
  });
  gis.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: Math.min(400, el.clientWidth || 320) });
}
