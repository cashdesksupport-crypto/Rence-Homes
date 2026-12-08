import { supabase, withHandler } from './helpers.js';

export default withHandler(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  let query = supabase.from('projects').select('*').order('sort', { ascending: true });
  if (req.query.kind) query = query.eq('kind', req.query.kind);
  const { data, error } = await query;
  if (error) throw error;
  return data;
});
