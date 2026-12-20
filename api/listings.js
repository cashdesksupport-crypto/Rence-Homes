import {
  supabase, withHandler, authenticate, requireRoles, requireWrite, assertOwns, applyScope, listingFields, LISTING_TYPES,
  LISTING_STATUSES, AGENT_STATUSES, logAudit, notifyAdmins, staffMap, withAgent, badRequest, notFound, forbidden, conflict,
  fmtMoney, text, num, optionalDate,
} from './helpers.js';

const REF_PREFIX = { land: 'RH-LAND', house: 'RH-HSE', stay: 'RH-STAY', car: 'RH-CAR' };
const safeLike = (value) => String(value).replace(/[%_,*()]/g, '').slice(0, 60);
const LISTING_READ_ROLES = ['dev', 'admin', 'manager', 'agent', 'caretaker', 'viewer'];
const CARETAKER_FIELDS = new Set(['id', 'status', 'current_mileage', 'next_service_mileage', 'next_service_date', 'access_note']);

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, LISTING_READ_ROLES, 'Your role does not have access to listings.');
    let query = applyScope(supabase.from('listings').select('*'), ctx);
    if (req.query.type && LISTING_TYPES.includes(String(req.query.type))) query = query.eq('type', req.query.type);
    if (req.query.status && LISTING_STATUSES.includes(String(req.query.status))) query = query.eq('status', req.query.status);
    if (req.query.q) {
      const term = safeLike(req.query.q);
      query = query.or(`title.ilike.*${term}*,location.ilike.*${term}*,ref.ilike.*${term}*`);
    }
    const { data, error } = await query.order('updated_at', { ascending: false });
    if (error) throw error;
    const staff = await staffMap();
    return (data || []).map((row) => withAgent(row, staff));
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const type = String(body.type || 'land');
    if (!LISTING_TYPES.includes(type)) throw badRequest('Choose a listing type.');
    let status = 'draft';
    if (ctx.role === 'agent') {
      if (AGENT_STATUSES.includes(body.status)) status = body.status;
      if (body.status === 'published') throw forbidden('Agents cannot publish listings directly. Save the listing as Pending approval instead.');
    } else if (LISTING_STATUSES.includes(body.status)) {
      status = body.status;
    }
    const fields = listingFields(body, type, { forPublish: status === 'published' });
    let agentId = ctx.staffId;
    if (ctx.role !== 'agent' && body.agent_id) {
      const { data: staffRow } = await supabase.from('staff').select('id, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!staffRow || staffRow.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
      agentId = staffRow.id;
    }
    const { data, error } = await supabase
      .from('listings')
      .insert({ ...fields, type, status, agent_id: agentId, created_by: ctx.staffId, is_sample: false })
      .select('*')
      .single();
    if (error) throw error;
    const ref = `${REF_PREFIX[type]}-${String(data.id).padStart(4, '0')}`;
    const { data: saved } = await supabase.from('listings').update({ ref }).eq('id', data.id).select('*').single();
    const row = saved || { ...data, ref };

    await logAudit(ctx, status === 'pending' ? 'listing.submitted' : 'listing.created', 'listings', row.id, { title: row.title, type, status });
    if (ctx.role === 'agent') {
      await notifyAdmins(
        'listing',
        `${ctx.profile.name} added "${row.title}"${status === 'pending' ? ' for your approval' : ' as a draft'}.`,
        status === 'pending' ? '/portal/approvals' : `/portal/listings/${row.id}/edit`,
      );
    } else if (status === 'pending') {
      await notifyAdmins('approval', `"${row.title}" is waiting for approval.`, '/portal/approvals', ctx.staffId);
    }
    return res.status(201).json(withAgent(row, { [ctx.staffId]: ctx.profile }));
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    if (ctx.role !== 'caretaker') requireWrite(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    if (!Number.isInteger(id)) throw badRequest('Listing id is required.');
    const { data: existing, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!existing) throw notFound('That listing no longer exists.');

    if (ctx.role === 'caretaker') {
      for (const k of Object.keys(body)) {
        if (!CARETAKER_FIELDS.has(k)) {
          throw forbidden('Caretakers can only update maintenance status, mileage, service dates and access notes.');
        }
      }
      const patch = { updated_at: new Date().toISOString() };
      if ('status' in body && body.status !== existing.status) {
        if (!['published', 'maintenance'].includes(existing.status) || !['published', 'maintenance'].includes(body.status)) {
          throw forbidden('Caretakers can only switch active listings between Published and Maintenance.');
        }
        patch.status = body.status;
      }
      if ('access_note' in body) patch.access_note = text(body.access_note, 'Access note', { max: 300 });
      if (existing.type === 'car') {
        if ('current_mileage' in body) patch.current_mileage = num(body.current_mileage, 'Current mileage', { min: 0, integer: true });
        if ('next_service_mileage' in body) patch.next_service_mileage = num(body.next_service_mileage, 'Next service mileage', { min: 0, integer: true });
        if ('next_service_date' in body) patch.next_service_date = optionalDate(body.next_service_date, 'Next service date');
      }
      const { data: updated, error: updateError } = await supabase.from('listings').update(patch).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'listing.updated', 'listings', id, { title: existing.title, status: updated.status, fields: Object.keys(patch) });
      const staff = await staffMap();
      return withAgent(updated, staff);
    }

    assertOwns(ctx, existing, 'listing');

    const fields = listingFields({ ...existing, ...body }, existing.type, { forPublish: false });
    let status = existing.status;
    if (body.status && body.status !== existing.status) {
      if (ctx.role === 'agent') {
        if (!AGENT_STATUSES.includes(body.status)) {
          throw forbidden('Agents can only save listings as Draft or Pending approval. An Administrator publishes them.');
        }
        status = body.status;
      } else if (LISTING_STATUSES.includes(body.status)) {
        if (body.status === 'published') listingFields({ ...existing, ...fields }, existing.type, { forPublish: true });
        status = body.status;
      }
    }

    const changes = {};
    const newPrice = 'price' in fields ? fields.price : existing.price;
    if (Number(newPrice ?? 0) !== Number(existing.price ?? 0)) changes.price = { from: existing.price, to: newPrice };
    for (const key of ['nightly_rate', 'daily_rate']) {
      if (key in fields && Number(fields[key] ?? 0) !== Number(existing[key] ?? 0)) {
        changes[key] = { from: existing[key], to: fields[key] };
      }
    }

    let nextAgentId = existing.agent_id;
    if (ctx.role !== 'agent' && body.agent_id !== undefined) {
      if (body.agent_id === '' || body.agent_id === null) {
        nextAgentId = null;
      } else {
        const candidateId = Number(body.agent_id);
        if (candidateId !== existing.agent_id) {
          const { data: staffRow } = await supabase.from('staff').select('id, status').eq('id', candidateId).maybeSingle();
          if (!staffRow || staffRow.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
          nextAgentId = staffRow.id;
        }
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from('listings')
      .update({ ...fields, status, agent_id: nextAgentId, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    if (updateError) throw updateError;

    if (Object.keys(changes).length) {
      await logAudit(ctx, 'listing.price_changed', 'listings', id, { title: existing.title, changes });
      if (ctx.role !== 'admin' && ctx.role !== 'dev') {
        const parts = Object.entries(changes).map(([key, c]) => `${key === 'price' ? 'Price' : key === 'nightly_rate' ? 'Nightly rate' : 'Daily rate'}: ${fmtMoney(c.from)} → ${fmtMoney(c.to)}`);
        await notifyAdmins('price', `${ctx.profile.name} changed the price of "${existing.title}" (${parts.join(', ')}).`, `/portal/listings/${id}/edit`);
      }
    } else {
      await logAudit(ctx, 'listing.updated', 'listings', id, { title: existing.title, status });
    }
    if (ctx.role === 'agent' && existing.status === 'published') {
      await notifyAdmins('listing', `${ctx.profile.name} edited the published listing "${existing.title}".`, `/portal/listings/${id}/edit`);
    }
    if (ctx.role === 'agent' && status === 'pending' && existing.status !== 'pending') {
      await notifyAdmins('approval', `${ctx.profile.name} submitted "${existing.title}" for approval.`, '/portal/approvals');
    }
    const staff = await staffMap();
    return withAgent(updated, staff);
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const id = Number(req.body?.id ?? req.query.id);
    const { data: existing } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That listing no longer exists.');
    assertOwns(ctx, existing, 'listing');
    if (ctx.role === 'agent' && !AGENT_STATUSES.includes(existing.status)) {
      throw forbidden('Agents can only delete their own Draft or Pending listings. Ask an Administrator to archive a live listing.');
    }
    const [reservations, enquiries, viewings] = await Promise.all([
      supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('listing_id', id),
      supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('listing_id', id),
      supabase.from('viewings').select('id', { count: 'exact', head: true }).eq('listing_id', id),
    ]);
    const counts = [
      ['reservation', reservations.count || 0],
      ['enquir', enquiries.count || 0],
      ['viewing', viewings.count || 0],
    ].filter(([, c]) => c > 0);
    if (counts.length) {
      const parts = counts.map(([label, c]) => `${c} ${label}${label.endsWith('y') ? 'ies' : 's'}`.replace('enquiries', 'enquiries'));
      throw conflict(`This listing is linked to ${parts.join(', ')}. Move or delete those records first, or archive the listing instead.`);
    }
    await supabase.from('listings').delete().eq('id', id);
    await logAudit(ctx, 'listing.deleted', 'listings', id, { title: existing.title });
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
