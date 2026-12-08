import fs from 'node:fs';
import path from 'node:path';
import {
  supabase, withHandler, authenticate, requireDev, getSettings, logAudit, badRequest, validEmail, ROLES, ROLE_LABEL,
} from './helpers.js';
import { getResendStatus, sendSystemTestEmail } from './email.js';

function getUploadsStats() {
  const dir = path.resolve(process.cwd(), 'uploads');
  try {
    if (!fs.existsSync(dir)) return { exists: false, fileCount: 0, totalBytes: 0, writable: false };
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let fileCount = 0;
    let totalBytes = 0;
    for (const entry of entries) {
      if (entry.isFile()) {
        fileCount += 1;
        try {
          totalBytes += fs.statSync(path.join(dir, entry.name)).size;
        } catch {
          /* ignore */
        }
      }
    }
    let writable = false;
    try {
      fs.accessSync(dir, fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }
    return { exists: true, fileCount, totalBytes, writable };
  } catch {
    return { exists: false, fileCount: 0, totalBytes: 0, writable: false };
  }
}

export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);
  requireDev(ctx);

  if (req.method === 'GET') {
    const startedAt = Date.now();
    const [settings, staffRes, listingsRes, reservationsRes, paymentsRes, auditRes] = await Promise.all([
      getSettings(),
      supabase.from('staff').select('id, role, status, auth_user_id'),
      supabase.from('listings').select('id, status, type, is_sample'),
      supabase.from('reservations').select('id, status'),
      supabase.from('payments').select('id, status'),
      supabase.from('audit_logs').select('id, action, actor_name, created_at').order('created_at', { ascending: false }).limit(8),
    ]);

    const dbDiag = typeof supabase.auth.getDiagnostics === 'function'
      ? supabase.auth.getDiagnostics()
      : {
          storageMode: 'Remote Supabase PostgreSQL',
          dbFileBytes: 0,
          dbFileUpdatedAt: null,
          dbWritable: true,
          tableCounts: {},
          activeSessions: null,
          pendingCodes: 0,
          passwordCount: null,
          hashedPasswordCount: null,
        };

    const staffRows = staffRes.data || [];
    const roleBreakdown = ROLES.map((r) => ({
      role: r,
      label: ROLE_LABEL[r] || r,
      active: staffRows.filter((s) => s.role === r && s.status === 'active').length,
      disabled: staffRows.filter((s) => s.role === r && s.status === 'disabled').length,
      invited: staffRows.filter((s) => s.role === r && s.status === 'invited').length,
    }));

    const listingsRows = listingsRes.data || [];
    const reservationsRows = reservationsRes.data || [];
    const paymentsRows = paymentsRes.data || [];
    const resend = getResendStatus();
    const uploads = getUploadsStats();
    const mem = process.memoryUsage();
    const dbLatencyMs = Date.now() - startedAt;

    const components = [
      {
        id: 'api-server',
        name: 'Express API & SPA Router',
        category: 'Core Runtime',
        status: 'healthy',
        detail: `Node ${process.version} · Port ${process.env.PORT || 3000} · Response ${dbLatencyMs}ms`,
      },
      {
        id: 'database',
        name: 'Database & Persistence',
        category: 'Storage',
        status: dbDiag.dbWritable ? 'healthy' : 'degraded',
        detail: `${dbDiag.storageMode} · ${Object.keys(dbDiag.tableCounts || {}).length} tables · ${(dbDiag.dbFileBytes / 1024).toFixed(1)} KB`,
      },
      {
        id: 'auth-rbac',
        name: 'Authentication & Role Access',
        category: 'Security',
        status: 'healthy',
        detail: `${staffRows.filter((s) => s.status === 'active').length} active staff · ${dbDiag.hashedPasswordCount ?? staffRows.length} scrypt-hashed credentials`,
      },
      {
        id: 'resend-email',
        name: 'Resend Email Delivery API',
        category: 'Email & Auth',
        status: resend.configured ? 'healthy' : 'unconfigured',
        detail: resend.configured ? `Configured (${resend.from})` : 'Set RESEND_API_KEY in server environment secrets',
      },
      {
        id: 'public-site',
        name: 'Public Showcase Modules',
        category: 'Website',
        status: 'healthy',
        detail: `Land always live · Houses ${settings.module_houses ? 'ON' : 'OFF'} · Short stays ${settings.module_stays ? 'ON' : 'OFF'} · Car hire ${settings.module_cars ? 'ON' : 'OFF'}`,
      },
      {
        id: 'listings-approvals',
        name: 'Inventory & Approvals Pipeline',
        category: 'Operations',
        status: 'healthy',
        detail: `${listingsRows.filter((l) => l.status === 'published').length} published · ${listingsRows.filter((l) => l.status === 'pending').length} pending approval`,
      },
      {
        id: 'sales-formulas',
        name: 'Sales & Payment Auto-Formula Engine',
        category: 'Finance',
        status: 'healthy',
        detail: `${reservationsRows.length} reservations · ${paymentsRows.filter((p) => p.status === 'received').length} received payments`,
      },
      {
        id: 'media-uploads',
        name: 'Media & Uploads Storage',
        category: 'Storage',
        status: uploads.writable ? 'healthy' : 'degraded',
        detail: `${uploads.fileCount} uploaded files · ${(uploads.totalBytes / 1024).toFixed(1)} KB`,
      },
    ];

    return {
      checkedAt: new Date().toISOString(),
      runtime: {
        nodeVersion: process.version,
        platform: `${process.platform} (${process.arch})`,
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime()),
        port: Number(process.env.PORT || 3000),
        environment: process.env.K_SERVICE ? 'Cloud Run Production' : process.env.NODE_ENV === 'production' ? 'Production' : 'Development',
        rssMb: Math.round(mem.rss / 1048576),
        heapUsedMb: Math.round(mem.heapUsed / 1048576),
        heapTotalMb: Math.round(mem.heapTotal / 1048576),
        responseMs: dbLatencyMs,
      },
      database: dbDiag,
      resend,
      oauth: {
        googleConfigured: Boolean(process.env.VITE_GOOGLE_CLIENT_ID),
      },
      uploads,
      roleBreakdown,
      components,
      recentAudit: auditRes.data || [],
    };
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    if (body.action === 'test-resend') {
      const to = String(body.to || ctx.profile.email || '').trim().toLowerCase();
      if (!validEmail(to)) throw badRequest('Enter a valid recipient email address.');
      const sent = await sendSystemTestEmail({ to, actorName: ctx.profile.name });
      await logAudit(ctx, 'system.resend_test', 'system', 1, { to, message_id: sent.id });
      return { ok: true, id: sent.id, message: `Test email sent to ${to} via Resend.` };
    }

    if (body.action === 'maintenance-cleanup') {
      const removed = typeof supabase.auth.cleanupExpiredCodes === 'function' ? supabase.auth.cleanupExpiredCodes() : 0;
      await logAudit(ctx, 'system.maintenance_cleanup', 'system', 1, { expired_codes_removed: removed });
      return { ok: true, removed, message: `Maintenance cleanup complete (${removed} expired verification codes cleared).` };
    }

    throw badRequest('Unknown system action.');
  }

  return res.status(405).json({ error: 'Method not allowed.' });
});
