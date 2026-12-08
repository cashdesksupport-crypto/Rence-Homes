import { createClient } from '@supabase/supabase-js';
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
for (let i = 0; i < 3; i++) {
  const out = await anon.auth.signInWithPassword({ email: 'admin@rencehomes.co.ke', password: 'RenceAdmin2026!' });
  const s = out.data.session;
  console.log(i, 'error:', out.error?.message, 'keys:', s ? Object.keys(s).join(',') : null, 'access_token type:', typeof s?.access_token, 'len:', s?.access_token?.length, 'expires_at', s?.expires_at);
  await new Promise(r => setTimeout(r, 1500));
}
const raw = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@rencehomes.co.ke', password: 'RenceAdmin2026!' }) });
const j = await raw.json();
console.log('raw status', raw.status, 'access_token len', j.access_token?.length, 'keys', Object.keys(j).join(','));
process.exit(0);
