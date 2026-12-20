import {
  supabase, withHandler, authenticate, requireRoles, requireWrite, assertOwns, applyScope, logAudit, notifyAdmins, staffMap, withAgent,
  badRequest, notFound, text, validPhone, validEmail, conflict, forbidden, clientScopeLimited, assertClientAccess,
} from './helpers.js';

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'agent', 'accountant', 'viewer'], 'Your role does not have access to client records.');
    let query = supabase.from('clients').select('*');
    if (clientScopeLimited(ctx)) query = query.eq('agent_id', ctx.staffId);
    if (req.query.q) {
      const term = String(req.query.q).replace(/[%_,*()]/g, '').slice(0, 60);
      query = query.or(`name.ilike.*${term}*,phone.ilike.*${term}*,email.ilike.*${term}*`);
    }
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    const staff = await staffMap();
    return (data || []).map((row) => withAgent(row, staff));
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const name = text(body.name, 'Name', { required: true, max: 120 });
    const phone = text(body.phone, 'Phone', { max: 30 });
    if (phone && !validPhone(phone)) throw badRequest('Enter a valid phone number, for example 07XX XXX XXX.');
    const email = text(body.email, 'Email', { max: 160 });
    if (email && !validEmail(email)) throw badRequest('Enter a valid email address, or leave it empty.');
    let agentId = ctx.staffId;
    if (ctx.role !== 'agent' && body.agent_id) {
      const { data: agent } = await supabase.from('staff').select('id, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!agent || agent.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
      agentId = agent.id;
    }
    const row = {
      name,
      phone,
      email,
      id_number: text(body.id_number, 'ID number', { max: 40 }),
      notes: text(body.notes, 'Notes', { max: 2000 }),
      source: text(body.source, 'Source', { max: 60 }) || 'dashboard',
      agent_id: agentId,
      is_sample: false,
    };
    const { data, error } = await supabase.from('clients').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'client.created', 'clients', data.id, { name });
    if (ctx.role === 'agent') await notifyAdmins('client', `${ctx.profile.name} added client ${name}.`, '/portal/clients');
    return res.status(201).json(withAgent(data, { [ctx.staffId]: ctx.profile }));
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    const { data: existing, error } = await supabase.from('clients').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!existing) throw notFound('That client no longer exists.');
    assertClientAccess(ctx, existing);
    const patch = {};
    if (body.name !== undefined) patch.name = text(body.name, 'Name', { required: true, max: 120 });
    if (body.phone !== undefined) {
      patch.phone = text(body.phone, 'Phone', { max: 30 });
      if (patch.phone && !validPhone(patch.phone)) throw badRequest('Enter a valid phone number, for example 07XX XXX XXX.');
    }
    if (body.email !== undefined) {
      patch.email = text(body.email, 'Email', { max: 160 });
      if (patch.email && !validEmail(patch.email)) throw badRequest('Enter a valid email address, or leave it empty.');
    }
    if (body.id_number !== undefined) patch.id_number = text(body.id_number, 'ID number', { max: 40 });
    if (body.notes !== undefined) patch.notes = text(body.notes, 'Notes', { max: 2000 });
    if (body.source !== undefined) patch.source = text(body.source, 'Source', { max: 60 });
    if (body.agent_id !== undefined && Number(body.agent_id) !== existing.agent_id) {
      if (ctx.role === 'agent') throw forbidden('Only an Administrator or Manager can reassign a client to another agent.');
      const { data: agent } = await supabase.from('staff').select('id, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!agent || agent.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
      patch.agent_id = agent.id;
    }
    if (!Object.keys(patch).length) throw badRequest('Nothing to update.');
    const { data: updated, error: updateError } = await supabase.from('clients').update(patch).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, 'client.updated', 'clients', id, { name: updated.name });
    const staff = await staffMap();
    return withAgent(updated, staff);
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const id = Number(req.body?.id);
    const { data: existing } = await supabase.from('clients').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That client no longer exists.');
    assertClientAccess(ctx, existing);
    const [viewings, reservations, enquiries] = await Promise.all([
      supabase.from('viewings').select('id', { count: 'exact', head: true }).eq('client_id', id),
      supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('client_id', id),
      supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('converted_client_id', id),
    ]);
    const counts = [['viewing', viewings.count || 0], ['reservation', reservations.count || 0], ['enquir', enquiries.count || 0]].filter(([, c]) => c > 0);
    if (counts.length) {
      const parts = counts.map(([label, c]) => `${c} ${label}${label === 'enquir' ? 'ies' : 's'}`);
      throw conflict(`This client is linked to ${parts.join(', ')}. Delete or move those records first.`);
    }
    await supabase.from('clients').delete().eq('id', id);
    await logAudit(ctx, 'client.deleted', 'clients', id, { name: existing.name });
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
