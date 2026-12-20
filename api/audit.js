import { supabase, withHandler, authenticate, requireManager, badRequest, isDate, todayISO, HttpError, BUSINESS_TZ_OFFSET } from './helpers.js';

const CSV_LIMIT = 5000;

const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function buildQuery(q, { columns = '*' } = {}) {
  let query = supabase.from('audit_logs').select(columns);
  if (q.entity) query = query.eq('entity', String(q.entity).slice(0, 40));
  if (q.action) query = query.eq('action', String(q.action).slice(0, 60));
  if (q.actor !== undefined && q.actor !== '') {
    if (q.actor === 'system') query = query.is('actor_id', null);
    else {
      const actorId = Number(q.actor);
      if (!Number.isInteger(actorId)) throw badRequest('Choose a valid staff member to filter by.');
      query = query.eq('actor_id', actorId);
    }
  }
  if (q.entity_id) query = query.eq('entity_id', String(q.entity_id).slice(0, 40));
  const from = q.from ? String(q.from) : '';
  const to = q.to ? String(q.to) : '';
  if (from && !isDate(from)) throw badRequest('The "from" date must be YYYY-MM-DD.');
  if (to && !isDate(to)) throw badRequest('The "to" date must be YYYY-MM-DD.');
  if (from && to && from > to) throw badRequest('The "from" date must be on or before the "to" date.');
  // Dates are business days in Nairobi time.
  if (from) query = query.gte('created_at', `${from}T00:00:00${BUSINESS_TZ_OFFSET}`);
  if (to) query = query.lte('created_at', `${to}T23:59:59.999${BUSINESS_TZ_OFFSET}`);
  return query;
}

/** Audit log: read-only. Entries are written by the server only and cannot be edited or deleted via the API. */
export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);
  requireManager(ctx);
  if (req.method !== 'GET') {
    throw new HttpError(405, 'The audit log is read-only. Entries cannot be changed or deleted.');
  }
  const q = req.query || {};

  if (q.meta) {
    const { data, error } = await supabase.from('audit_logs').select('action, entity, actor_id, actor_name');
    if (error) throw error;
    const actions = [...new Set((data || []).map((r) => r.action).filter(Boolean))].sort();
    const entities = [...new Set((data || []).map((r) => r.entity).filter(Boolean))].sort();
    const actorMap = new Map();
    for (const r of data || []) if (r.actor_id != null && !actorMap.has(r.actor_id)) actorMap.set(r.actor_id, r.actor_name);
    const actors = [...actorMap.entries()].map(([id, name]) => ({ id, name: name || `Staff #${id}` })).sort((a, b) => a.name.localeCompare(b.name));
    return { actions, entities, actors };
  }

  if (q.format === 'csv') {
    const { data, error } = await buildQuery(q).order('created_at', { ascending: false }).limit(CSV_LIMIT);
    if (error) throw error;
    const header = ['id', 'created_at', 'actor_id', 'actor_name', 'action', 'entity', 'entity_id', 'details'];
    const lines = [header.join(',')];
    for (const r of data || []) lines.push(header.map((k) => csvCell(r[k])).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rence-audit-log-${todayISO()}.csv"`);
    return res.status(200).send(`\uFEFF${lines.join('\r\n')}\r\n`);
  }

  const limit = Math.min(1000, Math.max(10, Number(q.limit) || 200));
  const { data, error } = await buildQuery(q).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
});
