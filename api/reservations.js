import {
  supabase, withHandler, authenticate, requireWrite, assertOwns, applyScope, enrichReservations, validateReservationDates,
  computedTotal, isDate, daysBetween, logAudit, notifyAdmins, badRequest, notFound, text, num, forbidden, conflict, fmtMoney,
} from './helpers.js';

export const RESERVATION_STATUSES = ['reserved', 'active', 'completed', 'cancelled'];

async function nextRef() {
  const year = new Date().toISOString().slice(0, 4);
  const { count } = await supabase.from('reservations').select('id', { count: 'exact', head: true }).like('ref', `RES-${year}-%`);
  return `RES-${year}-${String((count || 0) + 1).padStart(4, '0')}`;
}

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    let query = applyScope(supabase.from('reservations').select('*'), ctx);
    if (req.query.status && RESERVATION_STATUSES.includes(String(req.query.status))) query = query.eq('status', req.query.status);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    return enrichReservations(data);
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
    if (!client) throw notFound('Choose a client for this reservation.');
    if (!listing) throw notFound('Choose a listing for this reservation.');
    if (ctx.role === 'agent' && (client.agent_id !== ctx.staffId || listing.agent_id !== ctx.staffId)) {
      throw forbidden('Agents can only reserve their own listings for their own clients.');
    }
    if (['sold', 'archived', 'maintenance'].includes(listing.status)) {
      throw badRequest(`This listing is ${listing.status} and cannot be reserved. Choose another listing.`);
    }
    const status = RESERVATION_STATUSES.includes(body.status) ? body.status : 'reserved';
    const start_date = body.start_date ? String(body.start_date) : null;
    const end_date = body.end_date ? String(body.end_date) : null;
    if ((listing.type === 'stay' || listing.type === 'car') && (!start_date || !end_date)) {
      throw badRequest(listing.type === 'stay' ? 'Check-in and check-out dates are required.' : 'Pickup and return dates are required.');
    }
    if ((start_date && !isDate(start_date)) || (end_date && !isDate(end_date))) throw badRequest('Enter valid start and end dates.');
    if (start_date && end_date && daysBetween(start_date, end_date) <= 0) throw badRequest('The end date must be after the start date.');
    await validateReservationDates(listing, { start_date, end_date, status });

    const agreed = body.total === '' || body.total === undefined ? null : num(body.total, 'Agreed total', { min: 0 });
    const total = computedTotal(listing, start_date, end_date, agreed);
    const row = {
      ref: await nextRef(),
      client_id: clientId,
      listing_id: listingId,
      agent_id: ctx.role === 'agent' ? ctx.staffId : client.agent_id ?? ctx.staffId,
      start_date,
      end_date,
      total,
      payment_plan: text(body.payment_plan, 'Payment plan', { max: 600 }),
      status,
      notes: text(body.notes, 'Notes', { max: 2000 }),
    };
    const { data, error } = await supabase.from('reservations').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'reservation.created', 'reservations', data.id, { ref: data.ref, listing_id: listingId, client_id: clientId, total });
    if (ctx.role === 'agent') {
      await notifyAdmins('reservation', `${ctx.profile.name} created reservation ${data.ref} for "${listing.title}" (${fmtMoney(total)}).`, '/portal/reservations');
    }
    return res.status(201).json((await enrichReservations([data]))[0]);
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    const { data: existing, error } = await supabase.from('reservations').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!existing) throw notFound('That reservation no longer exists.');
    assertOwns(ctx, existing, 'reservation');
    const { data: listing } = await supabase.from('listings').select('*').eq('id', existing.listing_id).maybeSingle();
    if (!listing) throw notFound('The listing for this reservation no longer exists.');

    const status = body.status !== undefined ? body.status : existing.status;
    if (!RESERVATION_STATUSES.includes(status)) throw badRequest('Choose a valid reservation status.');
    const start_date = body.start_date !== undefined ? (body.start_date ? String(body.start_date) : null) : existing.start_date;
    const end_date = body.end_date !== undefined ? (body.end_date ? String(body.end_date) : null) : existing.end_date;
    if ((listing.type === 'stay' || listing.type === 'car') && (!start_date || !end_date)) {
      throw badRequest('This reservation needs both a start and an end date.');
    }
    await validateReservationDates(listing, { start_date, end_date, status }, id);

    let total = Number(existing.total || 0);
    if (body.total !== undefined) {
      const agreed = body.total === '' || body.total === null ? null : num(body.total, 'Agreed total', { min: 0 });
      total = computedTotal(listing, start_date, end_date, agreed);
    } else if (start_date !== existing.start_date || end_date !== existing.end_date) {
      total = computedTotal(listing, start_date, end_date, null);
    }

    const patch = {
      status,
      start_date,
      end_date,
      total,
      payment_plan: body.payment_plan !== undefined ? text(body.payment_plan, 'Payment plan', { max: 600 }) : existing.payment_plan,
      notes: body.notes !== undefined ? text(body.notes, 'Notes', { max: 2000 }) : existing.notes,
    };
    const { data: updated, error: updateError } = await supabase.from('reservations').update(patch).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, status !== existing.status ? 'reservation.status_changed' : 'reservation.updated', 'reservations', id, {
      ref: existing.ref, from: existing.status, to: status, total,
    });
    return (await enrichReservations([updated]))[0];
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireWrite(ctx);
    const id = Number(req.body?.id);
    const { data: existing } = await supabase.from('reservations').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That reservation no longer exists.');
    assertOwns(ctx, existing, 'reservation');
    const { count } = await supabase.from('payments').select('id', { count: 'exact', head: true }).eq('reservation_id', id);
    if ((count || 0) > 0) {
      throw conflict(`This reservation has ${count} payment${count > 1 ? 's' : ''} recorded. Delete those payments first, or cancel the reservation instead.`);
    }
    await supabase.from('reservations').delete().eq('id', id);
    await logAudit(ctx, 'reservation.deleted', 'reservations', id, { ref: existing.ref });
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
