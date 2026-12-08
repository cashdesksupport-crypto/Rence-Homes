import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { supabase, validEmail, logAudit } from './api/helpers.js';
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
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginId, password });
    if (error || !data?.session) {
      const msg = error?.message || 'Invalid login credentials';
      return res.status(msg.toLowerCase().includes('disabled') ? 403 : 401).json({ error: msg });
    }
    setSessionCookie(req, res, data.session.access_token);
    return res.json({ user: data.user, session: data.session });
  });

  app.post('/api/auth/signup', async (req, res) => {
    const { email, password } = req.body || {};
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      return res.status(400).json({ error: error.message || 'Could not create account.' });
    }
    if (data?.session?.access_token) setSessionCookie(req, res, data.session.access_token);
    return res.json({ user: data.user, session: data.session });
  });

  async function findActiveStaffByEmail(email) {
    const norm = String(email || '').trim().toLowerCase();
    if (!norm) return null;
    const { data: direct } = await supabase.from('staff').select('*').ilike('email', norm).maybeSingle();
    if (direct) return direct;

    const { data: secondary } = await supabase.from('staff').select('*').ilike('secondary_email', norm).maybeSingle();
    if (secondary) return secondary;

    const { data: companySettings } = await supabase.from('settings').select('email, listings_email').eq('id', 1).maybeSingle();
    const companyEmails = [companySettings?.email, companySettings?.listings_email]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    if (companyEmails.includes(norm)) {
      const { data: admins } = await supabase
        .from('staff')
        .select('*')
        .in('role', ['admin', 'dev'])
        .eq('status', 'active')
        .order('id', { ascending: true });
      const preferred =
        (admins || []).find((a) => a.role === 'admin') ||
        (admins || []).find((a) => a.role === 'dev') ||
        null;
      return preferred;
    }
    return null;
  }

  // Resend Email Code Sign-In & Password Reset routes
  app.post('/api/auth/email-code/request', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
      if (!isResendConfigured()) {
        return res.status(503).json({
          error: 'Resend email delivery is not configured yet. Add RESEND_API_KEY in server environment secrets, or sign in with your phone number and password.',
        });
      }
      const staffRow = await findActiveStaffByEmail(email);
      if (!staffRow) {
        return res.status(404).json({
          error: 'That email is not registered on the team. Ask Dev & Maintenance or an Administrator to add it in Team first.',
        });
      }
      if (staffRow.status !== 'active') {
        return res.status(403).json({
          error: 'This account is not active yet. Contact Dev & Maintenance or an Administrator.',
        });
      }
      if (typeof supabase.auth.createEmailCode !== 'function') {
        return res.status(501).json({ error: 'Email code login is only available with local auth.' });
      }
      const code = supabase.auth.createEmailCode(email, 'login');
      await sendAuthCodeEmail({ to: email, name: staffRow.name, code, purpose: 'login' });
      return res.json({
        ok: true,
        message: `A 6-digit sign-in code has been sent to ${email} via Resend. Check your inbox (and Spam/Updates).`,
      });
    } catch (err) {
      return res.status(502).json({ error: err?.message || 'Could not send verification email via Resend.' });
    }
  });

  app.post('/api/auth/email-code/verify', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    if (!validEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter your email address and the 6-digit verification code.' });
    }
    if (typeof supabase.auth.verifyEmailCode !== 'function') {
      return res.status(501).json({ error: 'Email code verification is only available with local auth.' });
    }
    const staffRow = await findActiveStaffByEmail(email);
    if (!staffRow || staffRow.status !== 'active') {
      return res.status(401).json({ error: 'Incorrect verification code or inactive account.' });
    }
    const check = supabase.auth.verifyEmailCode(email, code, 'login');
    if (!check.ok) {
      return res.status(401).json({ error: check.error });
    }
    const authResult = await supabase.auth.issueSessionForStaff(staffRow);
    setSessionCookie(req, res, authResult.session.access_token);
    await logAudit({ staffId: staffRow.id, profile: staffRow }, 'staff.email_code_signin', 'staff', staffRow.id, { email });
    return res.json(authResult);
  });

  app.post('/api/auth/password-reset/request', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
      if (!isResendConfigured()) {
        return res.status(503).json({
          error: 'Resend email delivery is not configured yet. Add RESEND_API_KEY in server environment secrets, or ask Dev & Maintenance / Admin to reset your password.',
        });
      }
      const staffRow = await findActiveStaffByEmail(email);
      if (!staffRow) {
        return res.status(404).json({
          error: 'That email is not registered on the team. Ask Dev & Maintenance or an Administrator to add it in Team first.',
        });
      }
      if (staffRow.status !== 'active') {
        return res.status(403).json({
          error: 'This account is not active yet. Contact Dev & Maintenance or an Administrator.',
        });
      }
      if (typeof supabase.auth.createEmailCode !== 'function') {
        return res.status(501).json({ error: 'Password reset codes are only available with local auth.' });
      }
      const code = supabase.auth.createEmailCode(email, 'reset');
      await sendAuthCodeEmail({ to: email, name: staffRow.name, code, purpose: 'reset' });
      return res.json({
        ok: true,
        message: `A 6-digit password reset code has been sent to ${email} via Resend. Check your inbox (and Spam/Updates).`,
      });
    } catch (err) {
      return res.status(502).json({ error: err?.message || 'Could not send reset email via Resend.' });
    }
  });

  app.post('/api/auth/password-reset/confirm', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!validEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter your email address and the 6-digit reset code.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    if (typeof supabase.auth.verifyEmailCode !== 'function') {
      return res.status(501).json({ error: 'Password reset codes are only available with local auth.' });
    }
    const staffRow = await findActiveStaffByEmail(email);
    if (!staffRow || staffRow.status !== 'active') {
      return res.status(401).json({ error: 'Invalid verification code or inactive account.' });
    }
    const check = supabase.auth.verifyEmailCode(email, code, 'reset');
    if (!check.ok) {
      return res.status(401).json({ error: check.error });
    }
    if (!staffRow.auth_user_id) {
      const issued = await supabase.auth.issueSessionForStaff(staffRow);
      staffRow.auth_user_id = issued.user.id;
    }
    await supabase.auth.updateOwnPassword(staffRow.auth_user_id, newPassword);
    await logAudit({ staffId: staffRow.id, profile: staffRow }, 'staff.password_reset_email', 'staff', staffRow.id, { email });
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
