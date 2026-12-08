import { supabase, withHandler, authenticate, badRequest } from './helpers.js';

export default withHandler(async (req) => {
  const ctx = await authenticate(req);

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('staff_id', ctx.staffId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return data || [];
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    if (body.all) {
      const { error } = await supabase.from('notifications').update({ read: true }).eq('staff_id', ctx.staffId).eq('read', false);
      if (error) throw error;
      return { ok: true };
    }
    const id = Number(body.id);
    if (!Number.isInteger(id)) throw badRequest('Notification id is required.');
    const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id).eq('staff_id', ctx.staffId);
    if (error) throw error;
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
