import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { supabase, validEmail, validPhone, normalizePhone, logAudit } from './api/helpers.js';
import { isResendConfigured, sendAuthCodeEmail } from './api/email.js';
import publicListings from './api/public-listings.js';
import publicProjects from './api/public-projects.js';
import publicSettings from './api/public-settings.js';
import approvals from './api/approvals.js';
import audit from './api/audit.js';
import backup from './api/backup.js';
import clients from './api/clients.js';
import enquiries from './api/enquiries.js';
import listings from './api/listings.js';
import me from './api/me.js';
import notifications from './api/notifications.js';
import overview from './api/overview.js';
import payments from './api/payments.js';
import reports from './api/reports.js';
import reservations from './api/reservations.js';
import settings from './api/settings.js';
import staff from './api/staff.js';
import systemHealth from './api/system-health.js';
import upload from './api/upload.js';
import viewings from './api/viewings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const envFile of ['.env', '.env.local']) {
  const full = path.join(__dirname, envFile);
  if (fs.existsSync(full) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(full);
    } catch {
      /* ignore optional env file errors */
    }
  }
}

const isProd = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && process.argv[idx + 1]) {
    const parsed = Number(process.argv[idx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (!isProd && process.env.DEFAULT_APP_PORT && (!process.env.PORT || process.env.PORT === process.env.NGINX_PORT)) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  return Number(process.env.PORT || process.env.DEFAULT_APP_PORT) || 3000;
}

const PORT = resolvePort();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  const uploadsPath = path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadsPath, { recursive: true });
  app.use('/uploads', express.static(uploadsPath));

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

  // Lightweight in-memory rate limit on /api/auth/* (40 attempts / 15 min per IP)
  const authRateHits = new Map();
  app.use('/api/auth', (req, res, next) => {
    if (req.method === 'GET') return next();
    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const rec = authRateHits.get(ip);
    if (!rec || now - rec.start > windowMs) {
      authRateHits.set(ip, { start: now, count: 1 });
      return next();
    }
    rec.count += 1;
    if (rec.count > 40) {
      return res.status(429).json({ error: 'Too many sign-in attempts. Wait a few minutes and try again.' });
    }
    return next();
  });

  // Local auth routes used when Supabase remote env vars are absent
  app.get('/api/auth/session', async (req, res) => {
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
  });

  app.post('/api/auth/signout', (req, res) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  app.post('/api/auth/signin', async (req, res) => {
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
  });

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

  app.post('/api/auth/signup', async (req, res) => {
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

      if (isResendConfigured() && typeof supabase.auth.createEmailCode === 'function') {
        if (!code) {
          const otp = supabase.auth.createEmailCode(found.deliveryEmail, 'signup');
          await sendAuthCodeEmail({ to: found.deliveryEmail, name: staffRow.name, code: otp, purpose: 'reset' });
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
  });

  // Resend Email Code Sign-In & Password Reset routes
  app.post('/api/auth/email-code/request', async (req, res) => {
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
  });

  app.post('/api/auth/email-code/verify', async (req, res) => {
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
  });

  app.post('/api/auth/password-reset/request', async (req, res) => {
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
  });

  app.post('/api/auth/password-reset/confirm', async (req, res) => {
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
  });

  // Public & portal API handlers
  app.all('/api/public/listings', publicListings);
  app.all('/api/public-listings', publicListings);
  app.all('/api/public/projects', publicProjects);
  app.all('/api/public-projects', publicProjects);
  app.all('/api/public/settings', publicSettings);
  app.all('/api/public-settings', publicSettings);

  app.all('/api/approvals', approvals);
  app.all('/api/audit', audit);
  app.all('/api/backup', backup);
  app.all('/api/clients', clients);
  app.all('/api/enquiries', enquiries);
  app.all('/api/listings', listings);
  app.all('/api/me', me);
  app.all('/api/notifications', notifications);
  app.all('/api/overview', overview);
  app.all('/api/payments', payments);
  app.all('/api/reports', reports);
  app.all('/api/reservations', reservations);
  app.all('/api/settings', settings);
  app.all('/api/staff', staff);
  app.all('/api/system-health', systemHealth);
  app.all('/api/upload', upload);
  app.all('/api/viewings', viewings);

  let servedByVite = false;
  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      servedByVite = true;
    } catch (err) {
      console.error('Failed to mount Vite dev middleware:', err);
      servedByVite = false;
    }
  }
  if (!servedByVite) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rence Homes server running on http://0.0.0.0:${PORT} (${servedByVite ? 'vite-dev' : 'dist'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
