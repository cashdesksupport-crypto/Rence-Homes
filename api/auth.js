import { supabase, usingLocalStore, validEmail, validPhone, normalizePhone, logAudit } from './helpers.js';
import crypto from 'node:crypto';
import { isResendConfigured, sendAuthCodeEmail } from './email.js';

/**
 * Local (JSON-store) authentication routes: /api/auth/<route>.
 * Works both under Express (server.ts) and as a Vercel function (see vercel.json rewrite).
 * When real Supabase is configured the frontend talks to Supabase Auth directly instead.
 */

const routes = {};

// Best-effort per-instance rate limit: 40 POSTs / 15 min per IP.
const authRateHits = new Map();
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.ip || req.socket?.remoteAddress || 'unknown');
}
function rateLimited(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const rec = authRateHits.get(ip);
  if (!rec || now - rec.start > windowMs) {
    authRateHits.set(ip, { start: now, count: 1 });
    return false;
  }
  rec.count += 1;
  return rec.count > 40;
}

function setSessionCookie(req, res, token) {
  const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  const parts = [`rence_sid=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'Max-Age=604800'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  const parts = ['rence_sid=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) parts.push('Secure', 'SameSite=None', 'Partitioned');
  else parts.push('SameSite=Lax');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function readCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

// Local auth routes used when Supabase remote env vars are absent
routes['GET session'] = async (req, res) => {
  const token = readCookie(req, 'rence_sid');
  if (!token) return res.json({ session: null });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    clearSessionCookie(req, res);
    return res.json({ session: null });
  }
  const { data: staffRow } = await supabase.from('staff').select('status').eq('auth_user_id', data.user.id).maybeSingle();
  if (!staffRow || staffRow.status !== 'active') {
    clearSessionCookie(req, res);
    return res.json({ session: null });
  }
  return res.json({ session: { access_token: token, refresh_token: token, user: data.user } });
};

routes['POST signout'] = async (req, res) => {
  const token = readCookie(req, 'rence_sid') || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (token) {
    const { data } = await supabase.auth.getUser(token);
    if (data?.user?.id) supabase.auth.revokeUserTokens?.(data.user.id);
  }
  clearSessionCookie(req, res);
  return res.json({ ok: true });
};

routes['POST signin'] = async (req, res) => {
  const { email, identifier, password } = req.body || {};
  const loginId = String(identifier ?? email ?? '').trim();
  const pw = typeof password === 'string' ? password : '';
  if (!loginId || !pw) {
    return res.status(400).json({ error: 'Enter your email/phone and password.' });
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email: loginId, password: pw });
  if (error || !data?.session) {
    const code = error?.code;
    const msg = error?.message || 'Incorrect email/phone or password.';
    const status = code === 'NEEDS_PASSWORD_SETUP' || msg.toLowerCase().includes('disabled') ? 403 : 401;
    return res.status(status).json({ error: msg, ...(code ? { code } : {}) });
  }
  setSessionCookie(req, res, data.session.access_token);
  return res.json({ user: data.user, session: data.session });
};

async function findStaffByEmailOrPhone(rawIdentifier) {
  const raw = String(rawIdentifier || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) {
    const norm = raw.toLowerCase();
    const { data: direct } = await supabase.from('staff').select('*').ilike('email', norm).maybeSingle();
    if (direct) return { staff: direct, deliveryEmail: norm };

    const { data: secondary } = await supabase.from('staff').select('*').ilike('secondary_email', norm).maybeSingle();
    if (secondary) return { staff: secondary, deliveryEmail: norm };

    const { data: companySettings } = await supabase.from('settings').select('email, listings_email').eq('id', 1).maybeSingle();
    const companyEmails = [companySettings?.email, companySettings?.listings_email]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    if (companyEmails.includes(norm)) {
      const { data: admins } = await supabase
        .from('staff')
        .select('*')
        .in('role', ['admin', 'dev'])
        .neq('status', 'disabled')
        .order('id', { ascending: true });
      const preferred =
        (admins || []).find((a) => a.role === 'admin') ||
        (admins || []).find((a) => a.role === 'dev') ||
        null;
      if (preferred) return { staff: preferred, deliveryEmail: norm };
    }
    return null;
  }

  const normPhone = normalizePhone(raw);
  if (normPhone.length >= 9) {
    const { data: allStaff } = await supabase.from('staff').select('*').order('id', { ascending: true });
    const matched =
      (allStaff || []).find((s) => s.status !== 'disabled' && s.phone && normalizePhone(s.phone) === normPhone) ||
      (allStaff || []).find((s) => s.phone && normalizePhone(s.phone) === normPhone) ||
      null;
    if (matched) {
      return { staff: matched, deliveryEmail: String(matched.email || matched.secondary_email || '').trim().toLowerCase() };
    }
  }
  return null;
}

routes['POST signup'] = async (req, res) => {
  try {
    const rawId = String(req.body?.identifier ?? req.body?.email ?? '').trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const code = String(req.body?.code || '').replace(/\s/g, '');
    if (!validEmail(rawId)) {
      return res.status(400).json({ error: 'Enter your invited staff email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Choose a password of at least 8 characters.' });
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password is too long (maximum 72 bytes).' });
    }

    const found = await findStaffByEmailOrPhone(rawId);
    if (!found?.staff) {
      return res.status(403).json({
        error: 'This email is not registered on the team. Ask Dev & Maintenance or an Administrator to add you in Team first.',
      });
    }
    const staffRow = found.staff;
    if (staffRow.status === 'disabled') {
      return res.status(403).json({
        error: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.',
      });
    }
    if (staffRow.auth_user_id && supabase.auth.hasPassword?.(staffRow.auth_user_id)) {
      return res.status(409).json({
        error: 'An account for this email is already set up. Sign in with your password, or use Forgot password / Email code.',
      });
    }

    // Activation always requires proof of inbox ownership. Without email delivery,
    // an Administrator must set the first password from Team instead.
    if (!isResendConfigured() || typeof supabase.auth.createEmailCode !== 'function') {
      return res.status(503).json({
        error: 'Self-service account activation needs email delivery (Resend). Ask Dev & Maintenance or an Administrator to set your password in Team.',
      });
    }
    {
      if (!code) {
        const otp = supabase.auth.createEmailCode(found.deliveryEmail, 'signup');
        await sendAuthCodeEmail({ to: found.deliveryEmail, name: staffRow.name, code: otp, purpose: 'signup' });
        return res.json({
          needsCode: true,
          message: `We sent a 6-digit verification code to ${found.deliveryEmail} via Resend. Enter it below to activate your account.`,
        });
      }
      if (!/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: 'Enter the 6-digit verification code sent to your email.' });
      }
      const check = supabase.auth.verifyEmailCode(found.deliveryEmail, code, 'signup');
      if (!check.ok) {
        return res.status(401).json({ error: check.error });
      }
    }

    const { data, error } = await supabase.auth.signUp({ email: found.deliveryEmail, password });
    if (error || !data?.session?.access_token) {
      return res.status(400).json({ error: error?.message || 'Could not activate account.' });
    }
    setSessionCookie(req, res, data.session.access_token);
    await logAudit({ staffId: staffRow.id, profile: staffRow }, 'staff.account_activated', 'staff', staffRow.id, {
      email: found.deliveryEmail,
    });
    return res.json({ user: data.user, session: data.session, message: 'Account activated. You are now signed in.' });
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Could not activate account.' });
  }
};

// Resend Email Code Sign-In & Password Reset routes
routes['POST email-code/request'] = async (req, res) => {
  try {
    const raw = String(req.body?.identifier ?? req.body?.email ?? '').trim();
    if (!validEmail(raw) && !validPhone(raw)) {
      return res.status(400).json({ error: 'Enter a valid registered email address or phone number.' });
    }
    if (!isResendConfigured()) {
      return res.status(503).json({
        error: 'Resend email delivery is not configured yet. Add RESEND_API_KEY in server environment secrets, or sign in with your phone number and password.',
      });
    }
    const found = await findStaffByEmailOrPhone(raw);
    if (!found?.staff || !found.deliveryEmail) {
      return res.status(404).json({
        error: 'That email or phone number is not registered on the team. Ask Dev & Maintenance or an Administrator to add it in Team first.',
      });
    }
    const staffRow = found.staff;
    if (staffRow.status === 'disabled') {
      return res.status(403).json({
        error: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.',
      });
    }
    if (typeof supabase.auth.createEmailCode !== 'function') {
      return res.status(501).json({ error: 'Email code login is only available with local auth.' });
    }
    const code = supabase.auth.createEmailCode(found.deliveryEmail, 'login');
    await sendAuthCodeEmail({ to: found.deliveryEmail, name: staffRow.name, code, purpose: 'login' });
    return res.json({
      ok: true,
      deliveryEmail: found.deliveryEmail,
      message: `A 6-digit sign-in code has been sent to ${found.deliveryEmail} via Resend. Check your inbox (and Spam/Updates).`,
    });
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Could not send verification email via Resend.' });
  }
};

routes['POST email-code/verify'] = async (req, res) => {
  const raw = String(req.body?.identifier ?? req.body?.email ?? '').trim();
  const code = String(req.body?.code || '').replace(/\s/g, '');
  if ((!validEmail(raw) && !validPhone(raw)) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter your registered email/phone and the 6-digit verification code.' });
  }
  if (typeof supabase.auth.verifyEmailCode !== 'function') {
    return res.status(501).json({ error: 'Email code verification is only available with local auth.' });
  }
  const found = await findStaffByEmailOrPhone(raw);
  if (!found?.staff || found.staff.status === 'disabled' || !found.deliveryEmail) {
    return res.status(401).json({ error: 'Incorrect verification code or disabled account.' });
  }
  const check = supabase.auth.verifyEmailCode(found.deliveryEmail, code, 'login');
  if (!check.ok) {
    return res.status(401).json({ error: check.error });
  }
  const authResult = await supabase.auth.issueSessionForStaff(found.staff);
  setSessionCookie(req, res, authResult.session.access_token);
  await logAudit({ staffId: found.staff.id, profile: found.staff }, 'staff.email_code_signin', 'staff', found.staff.id, {
    email: found.deliveryEmail,
  });
  return res.json(authResult);
};

routes['POST password-reset/request'] = async (req, res) => {
  try {
    const raw = String(req.body?.identifier ?? req.body?.email ?? '').trim();
    if (!validEmail(raw) && !validPhone(raw)) {
      return res.status(400).json({ error: 'Enter your registered email address or phone number.' });
    }
    if (!isResendConfigured()) {
      return res.status(503).json({
        error: 'Resend email delivery is not configured yet. Add RESEND_API_KEY in server environment secrets, or ask Dev & Maintenance / Admin to reset your password.',
      });
    }
    const found = await findStaffByEmailOrPhone(raw);
    if (!found?.staff || !found.deliveryEmail) {
      return res.status(404).json({
        error: 'That email or phone number is not registered on the team. Ask Dev & Maintenance or an Administrator to add it in Team first.',
      });
    }
    const staffRow = found.staff;
    if (staffRow.status === 'disabled') {
      return res.status(403).json({
        error: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.',
      });
    }
    if (typeof supabase.auth.createEmailCode !== 'function') {
      return res.status(501).json({ error: 'Password reset codes are only available with local auth.' });
    }
    const code = supabase.auth.createEmailCode(found.deliveryEmail, 'reset');
    await sendAuthCodeEmail({ to: found.deliveryEmail, name: staffRow.name, code, purpose: 'reset' });
    return res.json({
      ok: true,
      deliveryEmail: found.deliveryEmail,
      message: `A 6-digit password reset code has been sent to ${found.deliveryEmail} via Resend. Check your inbox (and Spam/Updates).`,
    });
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Could not send reset email via Resend.' });
  }
};

routes['POST password-reset/confirm'] = async (req, res) => {
  const raw = String(req.body?.identifier ?? req.body?.email ?? '').trim();
  const code = String(req.body?.code || '').replace(/\s/g, '');
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if ((!validEmail(raw) && !validPhone(raw)) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter your registered email/phone and the 6-digit reset code.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    return res.status(400).json({ error: 'Password is too long (maximum 72 bytes).' });
  }
  if (typeof supabase.auth.verifyEmailCode !== 'function') {
    return res.status(501).json({ error: 'Password reset codes are only available with local auth.' });
  }
  const found = await findStaffByEmailOrPhone(raw);
  if (!found?.staff || found.staff.status === 'disabled' || !found.deliveryEmail) {
    return res.status(401).json({ error: 'Invalid verification code or disabled account.' });
  }
  const staffRow = found.staff;
  const check = supabase.auth.verifyEmailCode(found.deliveryEmail, code, 'reset');
  if (!check.ok) {
    return res.status(401).json({ error: check.error });
  }
  if (!staffRow.auth_user_id) {
    const issued = await supabase.auth.issueSessionForStaff(staffRow);
    staffRow.auth_user_id = issued.user.id;
  }
  await supabase.auth.updateOwnPassword(staffRow.auth_user_id, newPassword);
  await logAudit({ staffId: staffRow.id, profile: staffRow }, 'staff.password_reset_email', 'staff', staffRow.id, {
    email: found.deliveryEmail,
  });
  const authResult = await supabase.auth.issueSessionForStaff(staffRow);
  setSessionCookie(req, res, authResult.session.access_token);
  return res.json({ ...authResult, message: 'Password updated. You are now signed in.' });
};


/* ------------------------------ Google sign-in (local store) ------------------------------ */
// Verifies a Google Identity Services ID token on the server and signs in the matching staff member.
// With real Supabase configured, the frontend uses Supabase's Google provider instead.

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
let googleKeys = { keys: [], fetchedAt: 0 };

async function googleJwks(forceRefresh = false) {
  if (!forceRefresh && googleKeys.keys.length && Date.now() - googleKeys.fetchedAt < 60 * 60 * 1000) return googleKeys.keys;
  const r = await fetch(GOOGLE_CERTS_URL);
  if (!r.ok) throw new Error('Could not reach Google to verify the sign-in.');
  const body = await r.json();
  googleKeys = { keys: body.keys || [], fetchedAt: Date.now() };
  return googleKeys.keys;
}

async function verifyGoogleIdToken(idToken, clientId) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) return null;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (header.alg !== 'RS256' || !header.kid) return null;
  let jwk = (await googleJwks()).find((k) => k.kid === header.kid);
  if (!jwk) jwk = (await googleJwks(true)).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'));
  if (!ok) return null;
  const now = Math.floor(Date.now() / 1000);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) return null;
  if (payload.aud !== clientId) return null;
  if (!payload.exp || payload.exp < now - 30) return null;
  if (payload.email_verified !== true && payload.email_verified !== 'true') return null;
  return payload;
}

routes['POST google'] = async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ error: 'Google sign-in is not configured. Add GOOGLE_CLIENT_ID on the server.' });
  const credential = String(req.body?.credential || '');
  if (!credential) return res.status(400).json({ error: 'Missing Google credential.' });
  const claims = await verifyGoogleIdToken(credential, clientId);
  if (!claims?.email) return res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
  const email = String(claims.email).trim().toLowerCase();
  const { data: byPrimary } = await supabase.from('staff').select('*').ilike('email', email).maybeSingle();
  let staffRow = byPrimary;
  if (!staffRow) {
    const { data: bySecondary } = await supabase.from('staff').select('*').ilike('secondary_email', email).maybeSingle();
    staffRow = bySecondary;
  }
  if (!staffRow) {
    return res.status(403).json({ error: `${email} is not registered on the team. Ask Dev & Maintenance or an Administrator to add it in Team first.` });
  }
  if (staffRow.status === 'disabled') {
    return res.status(403).json({ error: 'This account has been disabled. Contact Dev & Maintenance or an Administrator.' });
  }
  const authResult = await supabase.auth.issueSessionForStaff(staffRow);
  setSessionCookie(req, res, authResult.session.access_token);
  await logAudit({ staffId: staffRow.id, profile: staffRow }, 'staff.google_signin', 'staff', staffRow.id, { email });
  return res.json(authResult);
};

function routeName(req) {
  const fromQuery = req.query?.route;
  if (fromQuery) return String(Array.isArray(fromQuery) ? fromQuery.join('/') : fromQuery).replace(/^\/+|\/+$/g, '');
  const pathOnly = String(req.originalUrl || req.url || '').split('?')[0];
  return pathOnly.replace(/^\/api\/auth\/?/, '').replace(/\/+$/, '');
}

export default async function authHandler(req, res) {
  const name = `${req.method} ${routeName(req)}`;
  const handler = routes[name];
  if (!handler) return res.status(404).json({ error: 'Unknown sign-in route.' });
  if (!usingLocalStore && name !== 'POST signout') {
    return res.status(501).json({ error: 'Sign-in is handled by Supabase Auth in this environment.' });
  }
  if (req.method !== 'GET' && rateLimited(req)) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Wait a few minutes and try again.' });
  }
  try {
    return await handler(req, res);
  } catch (err) {
    console.error('[auth] unexpected error:', err);
    if (!res.writableEnded) return res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
}
