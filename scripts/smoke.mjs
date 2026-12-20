import { authenticate, getSettings, supabase, validateReservationDates, fleetAlerts, moduleEnabled, publicListing, enrichReservations } from '../api/helpers.js';
import { createClient } from '@supabase/supabase-js';

const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
if (!process.env.SMOKE_EMAIL || !process.env.SMOKE_PASSWORD) throw new Error('Set SMOKE_EMAIL and SMOKE_PASSWORD to run the smoke test.');
let token;
for (let i = 0; i < 4 && !token; i++) {
  const { data } = await anon.auth.signInWithPassword({ email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD });
  token = data.session?.access_token;
  if (!token) await new Promise((r) => setTimeout(r, 1500));
}
const ctx = await authenticate({ headers: { authorization: `Bearer ${token}` } });
console.log('ctx:', ctx.role, ctx.profile.name, 'staffId', ctx.staffId);

const settings = await getSettings();
console.log('settings:', settings.company_name, 'houses:', moduleEnabled(settings, 'house'), 'land:', moduleEnabled(settings, 'land'));

const { data: landListings } = await supabase.from('listings').select('*').eq('status', 'published').eq('type', 'land');
console.log('public land:', landListings.map((l) => l.ref));

const stay = (await supabase.from('listings').select('*').eq('id', 8).single()).data;
const tryRes = async (s, e, status = 'reserved') => {
  try { await validateReservationDates(stay, { start_date: s, end_date: e, status }); return 'OK'; } catch (err) { return `BLOCKED: ${err.message}`; }
};
console.log('overlap 18-20 Dec:', await tryRes('2026-12-18', '2026-12-20'));
console.log('free 22-24 Dec:', await tryRes('2026-12-22', '2026-12-24'));
console.log('blocked 6-8 Jan:', await tryRes('2027-01-06', '2027-01-08'));
console.log('1 night:', await tryRes('2026-12-25', '2026-12-26'));
console.log('cancelled skips overlap:', await tryRes('2026-12-18', '2026-12-20', 'cancelled'));

const car = (await supabase.from('listings').select('*').eq('id', 9).single()).data;
try { await validateReservationDates(car, { start_date: '2026-12-10', end_date: '2026-12-20', status: 'reserved' }); console.log('car past insurance: OK'); } catch (e) { console.log('car past insurance: BLOCKED:', e.message); }

const cars = (await supabase.from('listings').select('*').eq('type', 'car')).data;
console.log('fleet alerts:', fleetAlerts(cars, '2026-12-07').map((a) => `${a.level}:${a.reason}`));
console.log('public car private keys remaining:', Object.keys(publicListing(car)).filter((k) => ['insurer', 'driver_name', 'reg_no'].includes(k)));
const res = (await supabase.from('reservations').select('*')).data;
console.log('enriched:', (await enrichReservations(res)).map((r) => `${r.ref} ${r.paid}/${r.total} bal ${r.balance}`));
process.exit(0);
