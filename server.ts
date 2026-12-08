import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { supabase } from './api/helpers.js';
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
import upload from './api/upload.js';
import viewings from './api/viewings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  const uploadsPath = path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadsPath, { recursive: true });
  app.use('/uploads', express.static(uploadsPath));

  // Local auth routes used when Supabase remote env vars are absent
  app.post('/api/auth/signin', async (req, res) => {
    const { email, identifier, password } = req.body || {};
    const loginId = String(identifier ?? email ?? '').trim();
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginId, password });
    if (error || !data?.session) {
      const msg = error?.message || 'Invalid login credentials';
      return res.status(msg.toLowerCase().includes('disabled') ? 403 : 401).json({ error: msg });
    }
    return res.json({ user: data.user, session: data.session });
  });

  app.post('/api/auth/signup', async (req, res) => {
    const { email, password } = req.body || {};
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      return res.status(400).json({ error: error.message || 'Could not create account.' });
    }
    return res.json({ user: data.user, session: data.session });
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
    } catch {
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
    console.log(`Rence Homes server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
