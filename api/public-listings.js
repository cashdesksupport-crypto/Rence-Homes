import {
  supabase, withHandler, getSettings, moduleEnabled, publicListing, staffMap, withAgent, notFound, LISTING_TYPES,
} from './helpers.js';

const safeLike = (value) => String(value).replace(/[%_,*()]/g, '').slice(0, 60);

export default withHandler(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const settings = await getSettings();
  const staff = await staffMap();

  if (req.query.id) {
    const id = Number(req.query.id);
    if (!Number.isInteger(id)) throw notFound('This listing is not available.');
    const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data || data.status !== 'published' || !moduleEnabled(settings, data.type)) {
      throw notFound('This listing is not available. It may have been sold, reserved or is not yet published.');
    }
    return publicListing(withAgent(data, staff));
  }

  const requested = String(req.query.type || '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => LISTING_TYPES.includes(t));
  const types = requested.length ? requested : LISTING_TYPES;
  const enabled = types.filter((t) => moduleEnabled(settings, t));
  if (!enabled.length) return [];

  let query = supabase
    .from('listings')
    .select('*')
    .eq('status', 'published')
    .in('type', enabled);
  if (req.query.q) {
    const term = safeLike(req.query.q);
    query = query.or(`title.ilike.*${term}*,location.ilike.*${term}*,ref.ilike.*${term}*`);
  }
  const sort = req.query.sort === 'price_desc' ? 'price.desc' : req.query.sort === 'price_asc' ? 'price.asc' : 'id.asc';
  const [column, direction] = sort.split('.');
  query = query.order(column, { ascending: direction === 'asc', nullsFirst: false });
  if (req.query.limit) query = query.limit(Math.min(50, Math.max(1, Number(req.query.limit) || 1)));
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((row) => publicListing(withAgent(row, staff)));
});
