import { supabase, withHandler, authenticate, requireAdmin } from './helpers.js';

export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);
  requireAdmin(ctx);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });

  const tables = ['settings', 'staff', 'listings', 'clients', 'enquiries', 'viewings', 'reservations', 'payments', 'notifications', 'audit_logs', 'projects'];
  const backup = { app: 'Rence Homes Limited', exported_at: new Date().toISOString(), exported_by: ctx.profile.name, data: {} };
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*');
    if (error) throw error;
    backup.data[table] = table === 'staff' ? (data || []).map(({ auth_user_id, ...rest }) => rest) : data || [];
  }
  res.setHeader('Content-Disposition', `attachment; filename="rence-homes-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  return res.status(200).json(backup);
});
