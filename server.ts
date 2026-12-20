import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import auth from './api/auth.js';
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

  // Local sign-in routes (also deployed as a Vercel function via vercel.json)
  app.all('/api/auth/*route', auth);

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
