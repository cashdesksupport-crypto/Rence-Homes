import {
  supabase, withHandler, authenticate, requireRoles, requireWrite, assertOwns, applyScope, getSettings, moduleEnabled, logAudit, notify,
  notifyAdmins, staffMap, withAgent, badRequest, notFound, forbidden, text, validPhone, validEmail, normalizePhone,
} from './helpers.js';

// Best-effort spam guard for the public enquiry form: 5 submissions / 10 min per IP (per instance).
const publicHits = new Map();
function publicRateLimited(req) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || String(req.socket?.remoteAddress || 'unknown');
  const now = Date.now();
  const rec = publicHits.get(ip);
  if (!rec || now - rec.start > 10 * 60 * 1000) {
    publicHits.set(ip, { start: now, count: 1 });
    return false;
  }
  rec.count += 1;
  return rec.count > 5;
}

export const ENQUIRY_STATUSES = ['new', 'contacted', 'viewing scheduled', 'negotiating', 'won', 'lost'];

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'agent'], 'Your role does not have access to enquiries.');
    let query = applyScope(supabase.from('enquiries').select('*'), ctx);
    if (req.query.status && ENQUIRY_STATUSES.includes(String(req.query.status))) query = query.eq('status', req.query.status);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    const staff = await staffMap();
    const listingIds = [...new Set((data || []).map((e) => e.listing_id).filter(Boolean))];
    let listings = [];
    if (listingIds.length) {
      const { data: rows } = await supabase.from('listings').select('id, title, type').in('id', listingIds);
      listings = rows || [];
    }
    const listingById = Object.fromEntries(listings.map((l) => [l.id, l]));
    return (data || []).map((row) => ({
      ...withAgent(row, staff),
      listing_title: row.listing_id ? listingById[row.listing_id]?.title ?? null : null,
      listing_type: row.listing_id ? listingById[row.listing_id]?.type ?? null : null,
    }));
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const hasAuth = Boolean(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim());
    const ctx = hasAuth ? await authenticate(req) : null;
    if (ctx) requireWrite(ctx);
    if (!ctx) {
      // Honeypot: the public form sends an empty hidden "website" field; bots tend to fill it.
      if (body.website) return res.status(201).json({ ok: true });
      if (publicRateLimited(req)) {
        return res.status(429).json({ error: 'Too many enquiries from this connection. Please wait a few minutes or call us.' });
      }
    }

    const name = text(body.name, 'Name', { required: true, max: 120 });
    const phone = text(body.phone, 'Phone', { required: true, max: 30 });
    if (!validPhone(phone)) throw badRequest('Enter a valid phone number, for example 07XX XXX XXX or +254 7XX XXX XXX.');
    const email = text(body.email, 'Email', { max: 160 });
    if (email && !validEmail(email)) throw badRequest('Enter a valid email address, or leave it empty.');
    const message = text(body.message, 'Message', { max: 2000 });
    const preferred_start = body.preferred_start ? String(body.preferred_start) : null;
    const preferred_end = body.preferred_end ? String(body.preferred_end) : null;
    if ((preferred_start && !/^\d{4}-\d{2}-\d{2}$/.test(preferred_start)) || (preferred_end && !/^\d{4}-\d{2}-\d{2}$/.test(preferred_end))) {
      throw badRequest('Preferred dates must be valid dates.');
    }

    let listing = null;
    if (body.listing_id !== undefined && body.listing_id !== null && body.listing_id !== '') {
      const id = Number(body.listing_id);
      const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound('The listing you enquired about is no longer available.');
      if (!ctx) {
        const settings = await getSettings();
        if (data.status !== 'published' || !moduleEnabled(settings, data.type)) {
          throw notFound('The listing you enquired about is no longer available.');
        }
      }
      listing = data;
    }

    let agent_id;
    if (ctx && ctx.role !== 'agent' && body.agent_id) {
      const { data: agent } = await supabase.from('staff').select('id, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!agent || agent.status !== 'active') throw badRequest('Choose an active staff member to assign this enquiry to.');
      agent_id = agent.id;
    } else if (ctx && ctx.role === 'agent') agent_id = ctx.staffId;
    else agent_id = listing?.agent_id || (ctx ? ctx.staffId : null);

    const row = {
      name,
      phone,
      email,
      message,
      listing_id: listing?.id ?? null,
      preferred_start,
      preferred_end,
      agent_id,
      status: 'new',
      source: ctx ? 'dashboard' : 'website',
      converted_client_id: null,
      notes: text(body.notes, 'Notes', { max: 1000 }),
    };
    const { data, error } = await supabase.from('enquiries').insert(row).select('*').single();
    if (error) throw error;
    if (ctx) await logAudit(ctx, 'enquiry.created', 'enquiries', data.id, { name, listing_id: listing?.id ?? null });

    const listingLabel = listing ? ` about "${listing.title}"` : '';
    if (agent_id) await notify([agent_id], 'enquiry', `New enquiry from ${name}${listingLabel}. Phone: ${phone}.`, '/portal/enquiries');
    if (ctx && ctx.role === 'agent') {
      await notifyAdmins('enquiry', `${ctx.profile.name} added an enquiry from ${name}${listingLabel}.`, '/portal/enquiries');
    } else if (!ctx) {
      await notifyAdmins('enquiry', `New website enquiry from ${name}${listingLabel}.`, '/portal/enquiries', agent_id);
    }
    return res.status(201).json({ ok: true, id: data.id });
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    const { data: existing, error } = await supabase.from('enquiries').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!existing) throw notFound('That enquiry no longer exists.');
    assertOwns(ctx, existing, 'enquiry');

    if (body.action === 'convert') {
      if (existing.converted_client_id) {
        const { data: client } = await supabase.from('clients').select('*').eq('id', existing.converted_client_id).maybeSingle();
        if (client) return { ok: true, client, already: true };
      }
      // Link to an existing client with the same phone number instead of creating a duplicate.
      const phoneKey = normalizePhone(existing.phone);
      if (phoneKey) {
        let candidates = supabase.from('clients').select('*');
        if (ctx.role === 'agent') candidates = candidates.eq('agent_id', ctx.staffId);
        const { data: clientRows } = await candidates;
        const match = (clientRows || []).find((c) => c.phone && normalizePhone(c.phone) === phoneKey);
        if (match) {
          await supabase.from('enquiries').update({ converted_client_id: match.id }).eq('id', id);
          await logAudit(ctx, 'enquiry.converted', 'enquiries', id, { client_id: match.id, linked_existing: true, name: existing.name });
          const staff = await staffMap();
          return { ok: true, client: withAgent(match, staff), linked: true };
        }
      }
      const row = {
        name: existing.name,
        phone: existing.phone,
        email: existing.email,
        id_number: null,
        notes: existing.message ? `Enquiry: ${existing.message}` : 'Converted from an enquiry.',
        source: 'enquiry',
        agent_id: existing.agent_id ?? ctx.staffId,
        is_sample: false,
      };
      const { data: client, error: clientError } = await supabase.from('clients').insert(row).select('*').single();
      if (clientError) throw clientError;
      await supabase.from('enquiries').update({ converted_client_id: client.id }).eq('id', id);
      await logAudit(ctx, 'enquiry.converted', 'enquiries', id, { client_id: client.id, name: existing.name });
      const staff = await staffMap();
      return { ok: true, client: withAgent(client, staff) };
    }

    const patch = {};
    if (body.status !== undefined) {
      if (!ENQUIRY_STATUSES.includes(body.status)) throw badRequest('Choose a valid enquiry status.');
      patch.status = body.status;
    }
    if (body.notes !== undefined) patch.notes = text(body.notes, 'Notes', { max: 1000 });
    if (body.agent_id !== undefined && body.agent_id !== null && body.agent_id !== '' && Number(body.agent_id) !== existing.agent_id) {
      if (ctx.role === 'agent') throw forbidden('Only an Administrator or Manager can reassign an enquiry.');
      const { data: agent } = await supabase.from('staff').select('id, name, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!agent || agent.status !== 'active') throw badRequest('Choose an active staff member to assign this enquiry to.');
      patch.agent_id = agent.id;
      await notify([agent.id], 'enquiry', `${ctx.profile.name} assigned you an enquiry from ${existing.name}.`, '/portal/enquiries');
    }
    if (!Object.keys(patch).length) throw badRequest('Nothing to update.');
    const { data: updated, error: updateError } = await supabase.from('enquiries').update(patch).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, 'enquiry.updated', 'enquiries', id, { status: patch.status, agent_id: patch.agent_id });
    const staff = await staffMap();
    return withAgent(updated, staff);
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const id = Number(req.body?.id);
    const { data: existing } = await supabase.from('enquiries').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That enquiry no longer exists.');
    assertOwns(ctx, existing, 'enquiry');
    await supabase.from('enquiries').delete().eq('id', id);
    await logAudit(ctx, 'enquiry.deleted', 'enquiries', id, { name: existing.name });
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
