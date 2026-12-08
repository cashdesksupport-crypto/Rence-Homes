import { createClient } from '@supabase/supabase-js';

const hasRemoteUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
const hasRemoteAnon = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const useMock = !hasRemoteUrl || (!process.env.SUPABASE_SERVICE_ROLE_KEY && !hasRemoteAnon);

export const hasServiceKey = useMock || Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
export const supabase =
  useMock || process.env.SUPABASE_SERVICE_ROLE_KEY
    ? (await import('./db-client.js')).default
    : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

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
    res.setHeader('Access-Control-Allow-Origin', '*');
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

export const ROLES = ['admin', 'manager', 'agent', 'accountant', 'viewer'];
export const ROLE_LABEL = {
  admin: 'Admin',
  manager: 'Manager',
  agent: 'Agent',
  accountant: 'Accountant',
  viewer: 'Viewer',
};

const WRITE_ROLES = new Set(['admin', 'manager', 'agent']);
const MANAGER_ROLES = new Set(['admin', 'manager']);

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
    const email = user.email.toLowerCase();
    const byEmail = await supabase.from('staff').select('*').eq('email', email).maybeSingle();
    if (byEmail.error) throw byEmail.error;
    if (byEmail.data) {
      profile = byEmail.data;
      if (!profile.auth_user_id) {
        const patch = { auth_user_id: user.id };
        if (profile.status === 'invited') patch.status = 'active';
        const { data: linked } = await supabase.from('staff').update(patch).eq('id', profile.id).select('*').single();
        if (linked) profile = linked;
      }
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
    isAdmin: profile.role === 'admin',
    isManager: profile.role === 'manager',
    isAgent: profile.role === 'agent',
  };
}

export function requireWrite(ctx) {
  if (!WRITE_ROLES.has(ctx.role)) throw forbidden('Your role has read-only access.');
}
export function requireManager(ctx) {
  if (!MANAGER_ROLES.has(ctx.role)) throw forbidden('Only an Administrator or Manager can do that.');
}
export function requireAdmin(ctx) {
  if (ctx.role !== 'admin') throw forbidden('Only an Administrator can do that.');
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
  const { data } = await supabase.from('staff').select('id').eq('role', 'admin').eq('status', 'active');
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

export async function enrichReservations(rows) {
  if (!rows?.length) return [];
  const [clients, listings, staff, payments] = await Promise.all([
    fetchWhere('clients', 'id, name, phone', 'id', rows.map((r) => r.client_id)),
    fetchWhere('listings', 'id, title, type', 'id', rows.map((r) => r.listing_id)),
    staffMap(),
    fetchWhere('payments', 'reservation_id, amount, status', 'reservation_id', rows.map((r) => r.id)),
  ]);
  const clientById = Object.fromEntries(clients.map((c) => [c.id, c]));
  const listingById = Object.fromEntries(listings.map((l) => [l.id, l]));
  const paidBy = {};
  for (const p of payments) {
    if (p.status !== 'received') continue;
    paidBy[p.reservation_id] = (paidBy[p.reservation_id] || 0) + Number(p.amount || 0);
  }
  return rows.map((r) => {
    const paid = paidBy[r.id] || 0;
    const listing = listingById[r.listing_id];
    const client = clientById[r.client_id];
    const agent = r.agent_id ? staff[r.agent_id] : null;
    const nights =
      r.start_date && r.end_date
        ? Math.round((Date.parse(`${r.end_date}T00:00:00Z`) - Date.parse(`${r.start_date}T00:00:00Z`)) / 86400000)
        : null;
    return {
      ...r,
      client_name: client?.name ?? null,
      client_phone: client?.phone ?? null,
      listing_title: listing?.title ?? null,
      listing_type: listing?.type ?? null,
      agent_name: agent?.name ?? null,
      nights,
      paid,
      balance: Math.max(0, Number(r.total || 0) - paid),
    };
  });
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
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export function validPhone(p) {
  const s = String(p ?? '').trim();
  if (!/^[+\d][\d\s()-]{7,17}$/.test(s)) return false;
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
  module_houses: false,
  module_stays: false,
  module_cars: false,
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

export function computedTotal(listing, startDate, endDate, agreed) {
  if (agreed !== null && agreed !== undefined && agreed !== '') return Number(agreed);
  if ((listing.type === 'stay' || listing.type === 'car') && startDate && endDate) {
    return listingRate(listing) * daysBetween(startDate, endDate);
  }
  return Number(listing.price) || 0;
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

  const lat = out.lat === '' || out.lat === undefined ? null : Number(out.lat);
  const lng = out.lng === '' || out.lng === undefined ? null : Number(out.lng);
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

export const fmtMoney = (value) => `KES ${Number(value ?? 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
