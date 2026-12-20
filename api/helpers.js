import { createClient } from '@supabase/supabase-js';

const remoteUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
/**
 * Real Supabase is used whenever a URL and the service role key are configured.
 * The local JSON store is a development fallback only: it cannot persist on Vercel/serverless.
 */
export const usingLocalStore = !(remoteUrl && serviceKey);
if (usingLocalStore && process.env.VERCEL) {
  console.warn('[api] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set. The local JSON store does not persist on Vercel; data and uploads will be lost.');
}
export const hasServiceKey = true;
export const supabase = usingLocalStore
  ? (await import('./db-client.js')).default
  : createClient(remoteUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

/* ----------------------------- HTTP helpers ----------------------------- */

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'HttpError';
  }
}
export const badRequest = (message) => new HttpError(400, message);
export const unauthorized = (message = 'Please sign in to continue.') => new HttpError(401, message);
export const forbidden = (message = 'You do not have permission to do that.') => new HttpError(403, message);
export const notFound = (message = 'We could not find that record.') => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

export function withHandler(fn) {
  return async (req, res) => {
    if (String(req.url || '').startsWith('/api/public')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(204).end();
    try {
      const result = await fn(req, res);
      if (!res.writableEnded && result !== undefined) res.status(200).json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status >= 500) console.error('[api] unexpected error:', err);
      if (!res.writableEnded) res.status(status).json({ error: err?.message || 'Something went wrong. Please try again.' });
    }
  };
}

/* ------------------------------ Authentication ------------------------------ */

export const ROLES = ['dev', 'admin', 'manager', 'agent', 'accountant', 'caretaker', 'viewer'];
export const ROLE_LABEL = {
  dev: 'Dev & Maintenance',
  admin: 'Admin',
  manager: 'Manager',
  agent: 'Agent',
  accountant: 'Accountant',
  caretaker: 'Caretaker',
  viewer: 'Viewer',
};

const WRITE_ROLES = new Set(['dev', 'admin', 'manager', 'agent']);
const PAYMENT_ROLES = new Set(['dev', 'admin', 'manager', 'agent', 'accountant']);
/** Roles that may confirm pending payments as received, or void (reverse) a payment. */
export const PAYMENT_CONFIRM_ROLES = ['dev', 'admin', 'manager', 'accountant'];
const MANAGER_ROLES = new Set(['dev', 'admin', 'manager']);
const ADMIN_ROLES = new Set(['dev', 'admin']);

export function normalizePhone(p) {
  const digits = String(p ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 13 && digits.startsWith('2540')) return `254${digits.slice(4)}`;
  if (digits.length === 10 && digits.startsWith('0')) return `254${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('1'))) return `254${digits}`;
  return digits;
}

/** Verifies the Supabase JWT, loads the staff profile and links it to the auth user when needed. */
export async function authenticate(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw unauthorized();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) throw unauthorized('Your session has expired. Please sign in again.');
  const user = data.user;

  let profile = null;
  const byId = await supabase.from('staff').select('*').eq('auth_user_id', user.id).maybeSingle();
  if (byId.error) throw byId.error;
  profile = byId.data;

  if (!profile && user.email) {
    const email = String(user.email).trim().toLowerCase();
    const byEmail = await supabase.from('staff').select('*').ilike('email', email).maybeSingle();
    if (byEmail.error) throw byEmail.error;
    profile = byEmail.data;
    if (!profile) {
      const bySecondary = await supabase.from('staff').select('*').ilike('secondary_email', email).maybeSingle();
      if (bySecondary.error) throw bySecondary.error;
      profile = bySecondary.data;
    }
    if (profile && !profile.auth_user_id) {
      const patch = { auth_user_id: user.id };
      if (profile.status === 'invited') patch.status = 'active';
      const { data: linked } = await supabase.from('staff').update(patch).eq('id', profile.id).select('*').single();
      if (linked) profile = linked;
    }
  }

  if (!profile) throw forbidden('This sign-in is not registered as a staff member. Ask an Administrator to add you to the team.');
  if (profile.status === 'disabled') throw forbidden('This account has been disabled. Contact your Administrator.');
  if (profile.status === 'invited') throw forbidden('Your account is still being set up. Ask an Administrator to confirm your access.');

  return {
    user,
    profile,
    staffId: profile.id,
    role: profile.role,
    isDev: profile.role === 'dev',
    isAdmin: ADMIN_ROLES.has(profile.role),
    isManager: profile.role === 'manager',
    isAgent: profile.role === 'agent',
  };
}

export function requireRoles(ctx, allowed, message = 'Your role does not have access to this module.') {
  if (ctx.role === 'dev' && (allowed.includes('admin') || allowed.includes('dev'))) return;
  if (!allowed.includes(ctx.role)) throw forbidden(message);
}
export function requireWrite(ctx) {
  if (!WRITE_ROLES.has(ctx.role)) throw forbidden('Your role has read-only access.');
}
export function requirePaymentWrite(ctx) {
  if (!PAYMENT_ROLES.has(ctx.role)) throw forbidden('Your role cannot record payments.');
}
export function requirePaymentConfirm(ctx) {
  if (!PAYMENT_CONFIRM_ROLES.includes(ctx.role)) {
    throw forbidden('Only an Administrator, Manager or Accountant can confirm or void payments.');
  }
}
export function canConfirmPayments(ctx) {
  return PAYMENT_CONFIRM_ROLES.includes(ctx?.role);
}
/** Managers without "can view all clients" are limited to their own clients, like agents. */
export function clientScopeLimited(ctx) {
  return ctx.role === 'agent' || (ctx.role === 'manager' && !ctx.profile?.can_view_all_clients);
}
export function assertClientAccess(ctx, row) {
  if (!row) throw notFound('That client does not exist.');
  if (clientScopeLimited(ctx) && row.agent_id !== ctx.staffId) {
    throw forbidden('This client belongs to another agent. You can only work with your own clients.');
  }
  return row;
}
export function requireManager(ctx) {
  if (!MANAGER_ROLES.has(ctx.role)) throw forbidden('Only an Administrator or Manager can do that.');
}
export function requireAdmin(ctx) {
  if (!ADMIN_ROLES.has(ctx.role)) throw forbidden('Only an Administrator or Dev & Maintenance can do that.');
}
export function requireDev(ctx) {
  if (ctx.role !== 'dev') throw forbidden('Only Dev & Maintenance can access this resource.');
}
export function requireNotAgent(ctx) {
  if (ctx.role === 'agent') throw forbidden('Agents can only work with their own records.');
}
/** Returns a Supabase filter object that restricts agents to their own rows. */
export function agentScope(ctx) {
  return ctx.role === 'agent' ? { agent_id: ctx.staffId } : {};
}
export function assertOwns(ctx, row, label = 'record') {
  if (!row) throw notFound(`That ${label} does not exist.`);
  if (ctx.role === 'agent' && row.agent_id !== ctx.staffId) {
    throw forbidden(`This ${label} belongs to another agent. You can only work with your own ${label}s.`);
  }
  return row;
}
export function applyScope(query, ctx) {
  return ctx.role === 'agent' ? query.eq('agent_id', ctx.staffId) : query;
}

/* ------------------------------ Audit & notifications ------------------------------ */

export async function logAudit(ctx, action, entity, entityId = null, details = null) {
  try {
    await supabase.from('audit_logs').insert({
      actor_id: ctx?.staffId ?? null,
      actor_name: ctx?.profile?.name ?? 'System',
      action,
      entity,
      entity_id: entityId == null ? null : String(entityId),
      details,
    });
  } catch (err) {
    console.error('[audit] failed:', err?.message);
  }
}

export async function notify(staffIds, type, message, link = null) {
  const ids = [...new Set((staffIds || []).filter((id) => Number.isFinite(Number(id))))];
  if (!ids.length) return;
  try {
    await supabase
      .from('notifications')
      .insert(ids.map((id) => ({ staff_id: id, type, message, link, read: false })));
  } catch (err) {
    console.error('[notify] failed:', err?.message);
  }
}

export async function adminIds() {
  const { data } = await supabase.from('staff').select('id').in('role', ['dev', 'admin']).eq('status', 'active');
  return (data || []).map((r) => r.id);
}

/** Active staff who can confirm payments (dev, admin, manager, accountant). */
export async function paymentConfirmerIds() {
  const { data } = await supabase.from('staff').select('id').in('role', PAYMENT_CONFIRM_ROLES).eq('status', 'active');
  return (data || []).map((r) => r.id);
}

export async function notifyAdmins(type, message, link = null, exceptId = null) {
  const ids = (await adminIds()).filter((id) => id !== exceptId);
  await notify(ids, type, message, link);
}

/* ------------------------------ Lookups ------------------------------ */

export async function staffMap() {
  const { data } = await supabase.from('staff').select('id, name, phone, role');
  const map = {};
  for (const s of data || []) map[s.id] = s;
  return map;
}

export function withAgent(row, map) {
  if (!row) return row;
  const a = row.agent_id ? map[row.agent_id] : null;
  return { ...row, agent_name: a?.name ?? null, agent_phone: a?.phone ?? null };
}

const uniq = (arr) => [...new Set((arr || []).filter((v) => v !== null && v !== undefined && v !== ''))];

async function fetchWhere(table, columns, column, values) {
  const ids = uniq(values);
  if (!ids.length) return [];
  const { data, error } = await supabase.from(table).select(columns).in(column, ids);
  if (error) throw error;
  return data || [];
}

export function defaultCommissionRate(type) {
  return type === 'land' || type === 'house' ? 5 : 0;
}

export function isOneOffSaleListing(listing) {
  if (!listing) return false;
  return listing.type === 'land' || (listing.type === 'house' && listing.deal !== 'rent');
}

export async function enrichReservations(rows) {
  if (!rows?.length) return [];
  const [clients, listings, staff, payments] = await Promise.all([
    fetchWhere('clients', 'id, name, phone', 'id', rows.map((r) => r.client_id)),
    fetchWhere('listings', 'id, title, type, price, nightly_rate, daily_rate, deal', 'id', rows.map((r) => r.listing_id)),
    staffMap(),
    fetchWhere('payments', 'reservation_id, amount, status, purpose, paid_date', 'reservation_id', rows.map((r) => r.id)),
  ]);
  const clientById = Object.fromEntries(clients.map((c) => [c.id, c]));
  const listingById = Object.fromEntries(listings.map((l) => [l.id, l]));
  const paidBy = {};
  const pendingBy = {};
  const receivedRowsBy = {};
  for (const p of payments) {
    if (p.status === 'received') {
      paidBy[p.reservation_id] = (paidBy[p.reservation_id] || 0) + Number(p.amount || 0);
      (receivedRowsBy[p.reservation_id] ||= []).push(p);
    } else if (p.status === 'pending') {
      pendingBy[p.reservation_id] = (pendingBy[p.reservation_id] || 0) + Number(p.amount || 0);
    }
  }
  const today = todayISO();
  return rows.map((r) => {
    const paid = paidBy[r.id] || 0;
    const pendingPaid = pendingBy[r.id] || 0;
    const listing = listingById[r.listing_id];
    const client = clientById[r.client_id];
    const agent = r.agent_id ? staff[r.agent_id] : null;
    const nights =
      r.start_date && r.end_date
        ? Math.round((Date.parse(`${r.end_date}T00:00:00Z`) - Date.parse(`${r.start_date}T00:00:00Z`)) / 86400000)
        : null;
    const total = Number(r.total || 0);
    const discount = Math.max(0, Number(r.discount || 0));
    const subtotal = r.subtotal != null ? Number(r.subtotal) : total + discount;
    const balance = Math.max(0, total - paid);
    const collectionPct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
    const parsedMonths =
      r.instalment_months != null
        ? Number(r.instalment_months)
        : (() => {
            const match = String(r.payment_plan || '').match(/(\d+)\s*(?:monthly|months?|instalments?)/i);
            return match ? Number(match[1]) : 0;
          })();
    const instalmentMonths = Number.isFinite(parsedMonths) && parsedMonths > 0 ? Math.min(120, Math.round(parsedMonths)) : 0;
    const plan =
      instalmentMonths > 0 && r.status !== 'cancelled'
        ? instalmentPlan({
            total,
            months: instalmentMonths,
            startDate: r.start_date || dateOnly(r.created_at) || today,
            receivedPayments: receivedRowsBy[r.id] || [],
            today,
          })
        : null;
    const monthlyInstalment = plan && balance > 0 ? Math.min(balance, plan.instalment_amount) : 0;
    const commissionRate =
      r.commission_rate != null && r.commission_rate !== ''
        ? Number(r.commission_rate)
        : defaultCommissionRate(listing?.type);
    const commissionTotal = Math.round(total * (commissionRate / 100));
    const commissionEarned = Math.round(Math.min(paid, total) * (commissionRate / 100));
    const netRevenue = Math.max(0, paid - commissionEarned);

    return {
      ...r,
      client_name: client?.name ?? null,
      client_phone: client?.phone ?? null,
      listing_title: listing?.title ?? null,
      listing_type: listing?.type ?? null,
      agent_name: agent?.name ?? null,
      nights,
      subtotal,
      discount,
      paid,
      pending_paid: pendingPaid,
      balance,
      collection_pct: collectionPct,
      instalment_months: instalmentMonths || null,
      monthly_instalment: monthlyInstalment,
      commission_rate: commissionRate,
      commission_total: commissionTotal,
      commission_earned: commissionEarned,
      net_revenue: netRevenue,
      plan_start_date: plan?.start_date ?? null,
      deposit_paid: plan?.deposit ?? null,
      instalment_amount: plan?.instalment_amount ?? null,
      instalment_schedule: plan?.schedule ?? null,
      instalments_paid: plan?.instalments_paid ?? null,
      next_due_date: plan && balance > 0 ? plan.next_due_date : null,
      next_due_amount: plan && balance > 0 ? plan.next_due_amount : null,
      expected_to_date: plan?.expected_to_date ?? null,
      arrears: plan && balance > 0 ? plan.arrears : 0,
      overdue: Boolean(plan && balance > 0 && plan.arrears > 0.5),
      days_overdue: plan && balance > 0 ? plan.days_overdue : 0,
    };
  });
}

const DEPOSIT_PURPOSE = /deposit/i;

/**
 * Builds a monthly instalment schedule for a sale on a payment plan (typically land).
 * Deposit = received payments whose purpose mentions "deposit". The rest of the agreed total
 * is split into `months` equal instalments (last one absorbs rounding), due monthly from the
 * plan start date. Received payments are applied to instalments in order.
 */
export function instalmentPlan({ total, months, startDate, receivedPayments, today }) {
  const totalPaid = receivedPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const deposit = Math.min(
    total,
    receivedPayments.filter((p) => DEPOSIT_PURPOSE.test(String(p.purpose || ''))).reduce((s, p) => s + Number(p.amount || 0), 0),
  );
  const financed = Math.max(0, total - deposit);
  const base = Math.floor(financed / months);
  const start = isDate(startDate) ? startDate : today;
  let remaining = Math.max(0, totalPaid - deposit);
  const schedule = [];
  let expected = deposit;
  let nextDue = null;
  let arrears = 0;
  let firstOverdue = null;
  for (let i = 1; i <= months; i++) {
    const amount = i === months ? financed - base * (months - 1) : base;
    const due = addMonths(start, i);
    const paidAmount = Math.min(amount, remaining);
    remaining -= paidAmount;
    const outstanding = amount - paidAmount;
    let status = 'paid';
    if (outstanding > 0.5) {
      if (due < today) status = 'overdue';
      else if (paidAmount > 0) status = 'partial';
      else status = due === today ? 'due' : 'upcoming';
    }
    if (due <= today) expected += amount;
    if (status === 'overdue') {
      arrears += outstanding;
      if (!firstOverdue) firstOverdue = due;
    }
    if (!nextDue && outstanding > 0.5) nextDue = { due, amount: outstanding };
    schedule.push({ no: i, due_date: due, amount, paid_amount: paidAmount, outstanding, status });
  }
  return {
    start_date: start,
    deposit,
    instalment_amount: base || financed,
    schedule,
    instalments_paid: schedule.filter((s) => s.status === 'paid').length,
    next_due_date: nextDue?.due ?? null,
    next_due_amount: nextDue?.amount ?? 0,
    expected_to_date: Math.min(total, expected),
    arrears: Math.round(arrears),
    days_overdue: firstOverdue ? daysBetween(firstOverdue, today) : 0,
  };
}

/**
 * Automatically recalculates reservation status (active / completed) from received payments,
 * and syncs one-off sale listings (land, house-for-sale) between published -> reserved -> sold.
 */
export async function syncReservationAndListingState(reservationId, ctx = null) {
  const { data: reservation } = await supabase.from('reservations').select('*').eq('id', reservationId).maybeSingle();
  if (!reservation) return null;

  const [{ data: listing }, { data: payments }] = await Promise.all([
    supabase.from('listings').select('*').eq('id', reservation.listing_id).maybeSingle(),
    supabase.from('payments').select('amount, status').eq('reservation_id', reservationId),
  ]);

  const paid = (payments || [])
    .filter((p) => p.status === 'received')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const total = Number(reservation.total || 0);

  let nextResStatus = reservation.status;
  if (reservation.status !== 'cancelled') {
    if (total > 0 && paid >= total - 0.5) {
      nextResStatus = 'completed';
    } else if (paid > 0 && reservation.status === 'reserved') {
      nextResStatus = 'active';
    } else if (paid < total - 0.5 && reservation.status === 'completed') {
      nextResStatus = 'active';
    }
  }

  if (nextResStatus !== reservation.status) {
    await supabase.from('reservations').update({ status: nextResStatus }).eq('id', reservationId);
    await logAudit(ctx, 'reservation.auto_status', 'reservations', reservationId, {
      ref: reservation.ref,
      from: reservation.status,
      to: nextResStatus,
      paid,
      total,
    });
  }

  if (listing && isOneOffSaleListing(listing) && !['draft', 'pending', 'archived', 'maintenance'].includes(listing.status)) {
    const { data: siblingReservations } = await supabase
      .from('reservations')
      .select('id, status')
      .eq('listing_id', listing.id);
    const activeList = (siblingReservations || []).map((r) => (r.id === reservationId ? { ...r, status: nextResStatus } : r));

    const hasCompleted = activeList.some((r) => r.status === 'completed');
    const hasOpen = activeList.some((r) => r.status === 'reserved' || r.status === 'active');

    let nextListingStatus = listing.status;
    if (hasCompleted) nextListingStatus = 'sold';
    else if (hasOpen) nextListingStatus = 'reserved';
    else if (listing.status === 'reserved' || listing.status === 'sold') nextListingStatus = 'published';

    if (nextListingStatus !== listing.status) {
      await supabase
        .from('listings')
        .update({ status: nextListingStatus, updated_at: nowISO() })
        .eq('id', listing.id);
      await logAudit(ctx, 'listing.auto_status', 'listings', listing.id, {
        title: listing.title,
        from: listing.status,
        to: nextListingStatus,
        reason: reservation.ref,
      });
      if (nextListingStatus === 'sold') {
        await notifyAdmins(
          'reservation',
          `${listing.title} is now Sold (full payment received on ${reservation.ref}).`,
          '/portal/reservations',
        );
      }
    }
  }

  return { paid, total, reservationStatus: nextResStatus };
}

export async function enrichPayments(rows) {
  if (!rows?.length) return [];
  const [reservations, clients, staff] = await Promise.all([
    fetchWhere('reservations', 'id, ref, listing_id, client_id', 'id', rows.map((p) => p.reservation_id)),
    fetchWhere('clients', 'id, name', 'id', rows.map((p) => p.client_id)),
    staffMap(),
  ]);
  const resById = Object.fromEntries(reservations.map((r) => [r.id, r]));
  const clientById = Object.fromEntries(clients.map((c) => [c.id, c]));
  const listingIds = uniq(reservations.map((r) => r.listing_id));
  const listings = await fetchWhere('listings', 'id, title, type', 'id', listingIds);
  const listingById = Object.fromEntries(listings.map((l) => [l.id, l]));
  return rows.map((p) => {
    const res = resById[p.reservation_id];
    const client = clientById[p.client_id ?? res?.client_id];
    return {
      ...p,
      reservation_ref: res?.ref ?? null,
      listing_title: res ? listingById[res.listing_id]?.title ?? null : null,
      listing_type: res ? listingById[res.listing_id]?.type ?? null : null,
      client_name: client?.name ?? null,
      recorded_by_name: p.recorded_by ? staff[p.recorded_by]?.name ?? null : null,
    };
  });
}

/* ------------------------------ Validation ------------------------------ */

export const isDate = (s) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
export const daysBetween = (a, b) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

const pad = (n, w = 2) => String(n).padStart(w, '0');
/** YYYY-MM-DD of a Date in UTC, built from its parts (does not rely on toISOString formatting). */
const utcDateString = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const nowISO = () => new Date().toISOString();
/** Business timezone: Rence Homes operates in Kenya (EAT, UTC+3, no DST). */
export const BUSINESS_TZ_OFFSET = '+03:00';
/** Today's date in Nairobi, so "today" does not roll over at 03:00 EAT on UTC servers. */
export const todayISO = () => utcDateString(new Date(Date.now() + 3 * 3600000));
export const addDays = (iso, n) => {
  const t = Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  return utcDateString(new Date(t + n * 86400000));
};
/** Adds calendar months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (iso, n) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return utcDateString(target);
};
/** Date part (YYYY-MM-DD) of a stored timestamp, or null when it cannot be parsed. */
export const dateOnly = (value) => {
  if (!value) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : utcDateString(new Date(t + 3 * 3600000));
};

export function validPhone(p) {
  const s = String(p ?? '').trim();
  if (!/^[+\d(][\d\s()-]{7,20}$/.test(s)) return false;
  const d = s.replace(/\D/g, '');
  return d.length >= 9 && d.length <= 15;
}
export function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e ?? '').trim());
}
export function text(value, label, { required = false, max = 4000 } = {}) {
  const s = typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
  if (required && !s) throw badRequest(`${label} is required.`);
  if (s.length > max) throw badRequest(`${label} is too long (maximum ${max} characters).`);
  return s || null;
}
export function num(value, label, { min = null, max = null, integer = false, required = false } = {}) {
  if (value === '' || value === null || value === undefined) {
    if (required) throw badRequest(`${label} is required.`);
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw badRequest(`${label} must be a number.`);
  if (integer && !Number.isInteger(n)) throw badRequest(`${label} must be a whole number.`);
  if (min !== null && n < min) throw badRequest(`${label} cannot be less than ${min}.`);
  if (max !== null && n > max) throw badRequest(`${label} cannot be more than ${max}.`);
  return n;
}
export function optionalDate(value, label) {
  if (!value) return null;
  if (!isDate(value)) throw badRequest(`${label} must be a valid date (YYYY-MM-DD).`);
  return value;
}
export function stringArray(value, label, maxItems = 20) {
  if (value === null || value === undefined || value === '') return [];
  const arr = Array.isArray(value) ? value : String(value).split(',');
  const cleaned = arr.map((v) => String(v).trim()).filter(Boolean);
  if (cleaned.length > maxItems) throw badRequest(`${label} allows a maximum of ${maxItems} items.`);
  return cleaned;
}

/* ------------------------------ Settings & public guards ------------------------------ */

export const DEFAULT_SETTINGS = {
  id: 1,
  company_name: 'Rence Homes Limited',
  tagline: 'Real Estate Redefined.',
  phone: '0700 288825',
  whatsapp: '254700288825',
  email: 'rencehomeslimited@gmail.com',
  listings_email: 'rencehomesltd@gmail.com',
  address: 'Philadelphia House, 4th Floor, Nairobi',
  registered: '3 November 2022',
  module_houses: true,
  module_stays: true,
  module_cars: true,
  facebook: '',
  instagram: '',
  updated_at: null,
};

export async function getSettings() {
  const { data } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data || {}) };
}

export function moduleEnabled(settings, type) {
  if (type === 'land') return true;
  if (type === 'house') return Boolean(settings.module_houses);
  if (type === 'stay') return Boolean(settings.module_stays);
  if (type === 'car') return Boolean(settings.module_cars);
  return false;
}

const CAR_PRIVATE_FIELDS = [
  'insurer',
  'policy_no',
  'insurance_expiry',
  'driver_name',
  'driver_phone',
  'driver_licence',
  'driver_licence_expiry',
  'current_mileage',
  'next_service_mileage',
  'next_service_date',
  'reg_no',
  'created_by',
  'is_sample',
];

/** Removes fleet-private and internal fields before a listing is shown to the public. */
export function publicListing(row) {
  if (!row) return row;
  const out = { ...row };
  for (const k of CAR_PRIVATE_FIELDS) delete out[k];
  return out;
}

/** Loads a listing for public display, enforcing module switches and the published-only rule. */
export async function loadPublicListing(id, settings) {
  const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data || data.status !== 'published' || !moduleEnabled(settings, data.type)) {
    throw notFound('This listing is not available. It may have been sold, reserved or is not yet published.');
  }
  return data;
}

/* ------------------------------ Listings ------------------------------ */

export const LISTING_TYPES = ['land', 'house', 'stay', 'car'];
export const LISTING_STATUSES = ['draft', 'pending', 'published', 'reserved', 'sold', 'archived', 'maintenance'];
export const AGENT_STATUSES = ['draft', 'pending'];

export function listingRate(listing) {
  if (listing.type === 'stay') return Number(listing.nightly_rate) || 0;
  if (listing.type === 'car') return Number(listing.daily_rate) || 0;
  return Number(listing.price) || 0;
}

export function computedSubtotal(listing, startDate, endDate) {
  if ((listing.type === 'stay' || listing.type === 'car') && startDate && endDate) {
    return Math.max(0, Math.round(listingRate(listing) * Math.max(1, daysBetween(startDate, endDate))));
  }
  return Math.max(0, Math.round(Number(listing.price) || 0));
}

export function computedTotal(listing, startDate, endDate, agreed, discount = 0) {
  if (agreed !== null && agreed !== undefined && agreed !== '') return Math.max(0, Math.round(Number(agreed)));
  const sub = computedSubtotal(listing, startDate, endDate);
  return Math.max(0, sub - Math.max(0, Math.round(Number(discount || 0))));
}

const TYPE_FIELDS = {
  land: ['plot_size', 'payment_terms'],
  house: ['deal', 'furnished', 'bedrooms', 'bathrooms'],
  stay: ['nightly_rate', 'min_nights', 'max_guests', 'bedrooms', 'furnishing', 'blocked_dates'],
  car: [
    'daily_rate', 'make', 'model', 'year', 'reg_no', 'seats', 'transmission', 'fuel', 'current_mileage',
    'next_service_mileage', 'next_service_date', 'insurer', 'policy_no', 'insurance_expiry', 'driver_name',
    'driver_phone', 'driver_licence', 'driver_licence_expiry',
  ],
};
const COMMON_FIELDS = [
  'title', 'location', 'description', 'price', 'show_price', 'features', 'photos', 'lat', 'lng', 'map_link',
  'access_note',
];

/** Whitelists, coerces and validates the fields for a listing of the given type. */
export function listingFields(body, type, { forPublish = false } = {}) {
  const allowed = [...COMMON_FIELDS, ...(TYPE_FIELDS[type] || [])];
  const out = {};
  for (const key of allowed) {
    if (!(key in body)) continue;
    out[key] = body[key];
  }

  out.title = text(out.title, 'Title', { required: true, max: 120 });
  out.location = text(out.location, 'Location or area', { required: true, max: 120 });
  out.description = text(out.description, 'Description', { max: 4000 });
  out.price = num(out.price, 'Price', { min: 0 });
  out.show_price = out.show_price === undefined ? true : Boolean(out.show_price);
  out.features = stringArray(out.features, 'Features');
  out.photos = stringArray(out.photos, 'Photos', 12).map((p) => String(p));
  out.map_link = text(out.map_link, 'Map link', { max: 500 });
  out.access_note = text(out.access_note, 'Access note', { max: 300 });

  const lat = out.lat === '' || out.lat === undefined || out.lat === null ? null : Number(out.lat);
  const lng = out.lng === '' || out.lng === undefined || out.lng === null ? null : Number(out.lng);
  if ((lat === null) !== (lng === null)) throw badRequest('Provide both latitude and longitude, or leave both empty.');
  if (lat !== null) {
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw badRequest('Latitude must be between -90 and 90.');
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw badRequest('Longitude must be between -180 and 180.');
  }
  out.lat = lat;
  out.lng = lng;

  if (type === 'land') {
    out.plot_size = text(out.plot_size, 'Plot size', { max: 60 });
    out.payment_terms = text(out.payment_terms, 'Payment terms', { max: 600 });
  }
  if (type === 'house') {
    if (out.deal !== undefined && out.deal !== null && out.deal !== '') {
      if (!['sale', 'rent'].includes(out.deal)) throw badRequest('Choose Sale or Rent.');
    }
    out.furnished = out.furnished === undefined || out.furnished === '' ? null : Boolean(out.furnished);
    out.bedrooms = num(out.bedrooms, 'Bedrooms', { min: 0, max: 30, integer: true });
    out.bathrooms = num(out.bathrooms, 'Bathrooms', { min: 0, max: 30, integer: true });
  }
  if (type === 'stay') {
    out.nightly_rate = num(out.nightly_rate, 'Nightly rate', { min: 0 });
    out.min_nights = num(out.min_nights, 'Minimum nights', { min: 1, max: 60, integer: true }) ?? 1;
    out.max_guests = num(out.max_guests, 'Maximum guests', { min: 1, max: 50, integer: true });
    out.bedrooms = num(out.bedrooms, 'Bedrooms', { min: 0, max: 30, integer: true });
    out.furnishing = text(out.furnishing, 'Furnishing', { max: 60 });
    const blocked = Array.isArray(out.blocked_dates) ? out.blocked_dates : [];
    for (const range of blocked) {
      if (!range || !isDate(range.start) || !isDate(range.end) || range.end < range.start) {
        throw badRequest('Blocked dates must be valid ranges with the end on or after the start.');
      }
    }
    out.blocked_dates = blocked;
    if (forPublish && !(out.nightly_rate > 0)) throw badRequest('Add a nightly rate before publishing this stay.');
  }
  if (type === 'car') {
    out.daily_rate = num(out.daily_rate, 'Daily rate', { min: 0 });
    out.year = num(out.year, 'Year', { min: 1990, max: 2100, integer: true });
    out.seats = num(out.seats, 'Seats', { min: 1, max: 30, integer: true });
    out.current_mileage = num(out.current_mileage, 'Current mileage', { min: 0, integer: true });
    out.next_service_mileage = num(out.next_service_mileage, 'Next service mileage', { min: 0, integer: true });
    out.next_service_date = optionalDate(out.next_service_date, 'Next service date');
    out.insurance_expiry = optionalDate(out.insurance_expiry, 'Insurance expiry');
    out.driver_licence_expiry = optionalDate(out.driver_licence_expiry, 'Driver licence expiry');
    for (const key of ['make', 'model', 'reg_no', 'transmission', 'fuel', 'insurer', 'policy_no', 'driver_name', 'driver_phone', 'driver_licence']) {
      if (key in out) out[key] = text(out[key], key.replace(/_/g, ' '), { max: 120 });
    }
    if (forPublish) {
      if (!(out.daily_rate > 0)) throw badRequest('Add a daily rate before publishing this vehicle.');
      if (!out.reg_no) throw badRequest('Add the registration number before publishing this vehicle.');
      if (!out.insurance_expiry) throw badRequest('Add the insurance expiry date before publishing this vehicle.');
    }
  }
  return out;
}

/** Enforces availability rules for stays and cars: dates, overlap, blocked ranges, minimum nights, insurance. */
export async function validateReservationDates(listing, { start_date, end_date, status }, excludeId = null) {
  if (listing.type !== 'stay' && listing.type !== 'car') return;
  if (!isDate(start_date) || !isDate(end_date)) throw badRequest('Enter valid start and end dates.');
  if (daysBetween(start_date, end_date) <= 0) throw badRequest('The end date must be after the start date.');

  const counts = status === 'reserved' || status === 'active';
  if (listing.type === 'stay' && counts) {
    for (const range of listing.blocked_dates || []) {
      if (!range?.start || !range?.end) continue;
      if (range.start <= end_date && range.end >= start_date) {
        throw badRequest(`Those dates are blocked on this stay (${range.start} to ${range.end}). Please choose another range.`);
      }
    }
    const minNights = Number(listing.min_nights) || 1;
    if (daysBetween(start_date, end_date) < minNights) {
      throw badRequest(`This stay requires a minimum of ${minNights} night${minNights > 1 ? 's' : ''}.`);
    }
  }
  if (listing.type === 'car' && listing.insurance_expiry && listing.insurance_expiry < end_date) {
    throw badRequest(`This vehicle's insurance expires on ${listing.insurance_expiry}, before the hire ends. Renew the insurance before booking.`);
  }
  if (counts) {
    let query = supabase
      .from('reservations')
      .select('id, start_date, end_date')
      .eq('listing_id', listing.id)
      .in('status', ['reserved', 'active']);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query;
    if (error) throw error;
    for (const other of data || []) {
      if (other.start_date && other.end_date && other.start_date < end_date && other.end_date > start_date) {
        throw badRequest('Those dates are already reserved. Please choose another range.');
      }
    }
  }
}

/** Standard fleet compliance rules: red for insurance, amber for service and licence. */
export function fleetAlerts(cars, today) {
  const alerts = [];
  for (const car of cars) {
    if (!car.insurance_expiry) continue;
    if (car.insurance_expiry < today) {
      alerts.push({ listing_id: car.id, title: car.title, level: 'red', reason: 'Insurance expired', due: car.insurance_expiry });
    } else if (car.insurance_expiry <= addDays(today, 14)) {
      alerts.push({ listing_id: car.id, title: car.title, level: 'red', reason: 'Insurance expiring within 14 days', due: car.insurance_expiry });
    }
    if (car.next_service_date) {
      if (car.next_service_date < today) {
        alerts.push({ listing_id: car.id, title: car.title, level: 'amber', reason: 'Service overdue', due: car.next_service_date });
      } else if (car.next_service_date <= addDays(today, 14)) {
        alerts.push({ listing_id: car.id, title: car.title, level: 'amber', reason: 'Service due within 14 days', due: car.next_service_date });
      }
    }
    if (car.current_mileage != null && car.next_service_mileage != null && Number(car.current_mileage) >= Number(car.next_service_mileage)) {
      alerts.push({ listing_id: car.id, title: car.title, level: 'amber', reason: 'Service due by mileage', due: null });
    }
    if (car.driver_licence_expiry) {
      if (car.driver_licence_expiry < today) {
        alerts.push({ listing_id: car.id, title: car.title, level: 'amber', reason: 'Driver licence expired', due: car.driver_licence_expiry });
      } else if (car.driver_licence_expiry <= addDays(today, 30)) {
        alerts.push({ listing_id: car.id, title: car.title, level: 'amber', reason: 'Driver licence expiring within 30 days', due: car.driver_licence_expiry });
      }
    }
  }
  return alerts;
}

export async function countActiveAdmins() {
  const { count } = await supabase.from('staff').select('id', { count: 'exact' }).eq('role', 'admin').eq('status', 'active');
  return count || 0;
}

export async function countActiveDevs() {
  const { count } = await supabase.from('staff').select('id', { count: 'exact' }).eq('role', 'dev').eq('status', 'active');
  return count || 0;
}

export const fmtMoney = (value) => `KES ${Number(value ?? 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
