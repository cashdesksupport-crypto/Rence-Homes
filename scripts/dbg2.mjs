import { supabase } from '../api/helpers.js';
import { createClient } from '@supabase/supabase-js';
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const out = await anon.auth.signInWithPassword({ email: 'admin@rencehomes.co.ke', password: 'RenceAdmin2026!' });
console.log('login error:', out.error?.message, 'session?', !!out.data.session);
const tok = out.data.session?.access_token ?? '';
if (tok) {
  const r = await supabase.auth.getUser(tok);
  console.log('helpers supabase getUser:', r.error?.message, r.data?.user?.email);
}
process.exit(0);
