import {
  supabase, withHandler, authenticate, requireRoles, requireWrite, assertOwns, applyScope, logAudit, staffMap, withAgent, badRequest, notFound,
  text, isDate, forbidden,
} from './helpers.js';

export const VIEWING_STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no show'];

async function enrich(rows) {
  if (!rows?.length) return [];
  const staff = await staffMap();
  const clientIds = [...new Set(rows.map((r) => r.client_id))];
  const listingIds = [...new Set(rows.map((r) => r.listing_id))];
  const [{ data: clients }, { data: listings }] = await Promise.all([
    supabase.from('clients').select('id, name').in('id', clientIds),
    supabase.from('listings').select('id, title').in('id', listingIds),
  ]);
  const clientById = Object.fromEntries((clients || []).map((c) => [c.id, c]));
  const listingById = Object.fromEntries((listings || []).map((l) => [l.id, l]));
  return rows.map((row) => ({
    ...withAgent(row, staff),
    client_name: clientById[row.client_id]?.name ?? null,
    listing_title: listingById[row.listing_id]?.title ?? null,
  }));
}

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'agent', 'caretaker'], 'Your role does not have access to viewings.');
    const { data, error } = await applyScope(supabase.from('viewings').select('*'), ctx).order('date', { ascending: true }).order('time', { ascending: true });
    if (error) throw error;
    return enrich(data);
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const clientId = Number(body.client_id);
    const listingId = Number(body.listing_id);
    const [{ data: client }, { data: listing }] = await Promise.all([
      supabase.from('clients').select('*').eq('id', clientId).maybeSingle(),
      supabase.from('listings').select('*').eq('id', listingId).maybeSingle(),
    ]);
    if (!client) throw notFound('Choose a client for this viewing.');
    if (!listing) throw notFound('Choose a listing for this viewing.');
    if (ctx.role === 'agent' && (client.agent_id !== ctx.staffId || listing.agent_id !== ctx.staffId)) {
      throw forbidden('Agents can only schedule viewings for their own clients and listings.');
    }
    if (!isDate(body.date)) throw badRequest('Choose a valid viewing date.');
    const time = text(body.time, 'Time', { required: true, max: 10 });
    if (!/^\d{2}:\d{2}$/.test(time)) throw badRequest('Choose a valid viewing time.');
    const status = VIEWING_STATUSES.includes(body.status) ? body.status : 'scheduled';
    const row = {
      client_id: clientId,
      listing_id: listingId,
      date: body.date,
      time,
      status,
      notes: text(body.notes, 'Notes', { max: 1000 }),
      agent_id: ctx.role === 'agent' ? ctx.staffId : client.agent_id ?? ctx.staffId,
    };
    const { data, error } = await supabase.from('viewings').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'viewing.created', 'viewings', data.id, { client_id: clientId, listing_id: listingId, date: body.date, time });
    return res.status(201).json((await enrich([data]))[0]);
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    const { data: existing, error } = await supabase.from('viewings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!existing) throw notFound('That viewing no longer exists.');
    assertOwns(ctx, existing, 'viewing');
    const patch = {};
    if (body.date !== undefined) {
      if (!isDate(body.date)) throw badRequest('Choose a valid viewing date.');
      patch.date = body.date;
    }
    if (body.time !== undefined) {
      const time = text(body.time, 'Time', { required: true, max: 10 });
      if (!/^\d{2}:\d{2}$/.test(time)) throw badRequest('Choose a valid viewing time.');
      patch.time = time;
    }
    if (body.status !== undefined) {
      if (!VIEWING_STATUSES.includes(body.status)) throw badRequest('Choose a valid viewing status.');
      patch.status = body.status;
    }
    if (body.notes !== undefined) patch.notes = text(body.notes, 'Notes', { max: 1000 });
    const { data: updated, error: updateError } = await supabase.from('viewings').update(patch).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, 'viewing.updated', 'viewings', id, patch);
    return (await enrich([updated]))[0];
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const id = Number(req.body?.id);
    const { data: existing } = await supabase.from('viewings').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That viewing no longer exists.');
    assertOwns(ctx, existing, 'viewing');
    await supabase.from('viewings').delete().eq('id', id);
    await logAudit(ctx, 'viewing.deleted', 'viewings', id, null);
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
