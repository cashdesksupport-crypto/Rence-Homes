import { supabase, withHandler, authenticate, requireManager, badRequest } from './helpers.js';

export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);
  requireManager(ctx);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });

  const limit = Math.min(300, Math.max(10, Number(req.query.limit) || 100));
  let query = supabase.from('audit_logs').select('*');
  if (req.query.entity) query = query.eq('entity', String(req.query.entity));
  if (req.query.action) query = query.eq('action', String(req.query.action));
  const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
});
