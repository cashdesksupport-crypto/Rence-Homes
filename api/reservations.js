import {
  supabase, withHandler, authenticate, requireRoles, requireWrite, assertOwns, applyScope, enrichReservations, validateReservationDates,
  computedSubtotal, computedTotal, defaultCommissionRate, isOneOffSaleListing, syncReservationAndListingState,
  isDate, daysBetween, logAudit, notifyAdmins, notify, paymentConfirmerIds, canConfirmPayments, badRequest, notFound, text, num,
  forbidden, conflict, fmtMoney, todayISO, addDays, nowISO,
} from './helpers.js';

export const RESERVATION_STATUSES = ['reserved', 'active', 'completed', 'cancelled'];

async function nextRef() {
  const year = todayISO().slice(0, 4);
  const prefix = `RES-${year}-`;
  const { data } = await supabase.from('reservations').select('ref').like('ref', `${prefix}%`);
  let maxSeq = 0;
  for (const row of data || []) {
    const suffix = String(row.ref || '').slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > maxSeq) maxSeq = parsed;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

const RESERVABLE_LISTING_STATUSES = ['published', 'reserved'];

/** A land plot or house for sale can only carry one open (or completed) sale at a time. */
async function assertOneOffAvailable(listing, excludeId = null) {
  if (!isOneOffSaleListing(listing)) return;
  let query = supabase.from('reservations').select('id, ref, status').eq('listing_id', listing.id).in('status', ['reserved', 'active', 'completed']);
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query;
  if (error) throw error;
  if ((data || []).length) {
    const other = data[0];
    throw conflict(`"${listing.title}" already has ${other.status === 'completed' ? 'a completed sale' : 'an open reservation'} (${other.ref}). Cancel it before reserving this listing again.`);
  }
}

async function receivedTotal(reservationId) {
  const { data, error } = await supabase.from('payments').select('amount').eq('reservation_id', reservationId).eq('status', 'received');
  if (error) throw error;
  return (data || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

async function releaseListingIfUnused(listingId, ctx) {
  const { data: listing } = await supabase.from('listings').select('*').eq('id', listingId).maybeSingle();
  if (!listing || !isOneOffSaleListing(listing) || listing.status !== 'reserved') return;
  const { data: open } = await supabase
    .from('reservations')
    .select('id')
    .eq('listing_id', listingId)
    .in('status', ['reserved', 'active', 'completed']);
  if (!(open || []).length) {
    await supabase.from('listings').update({ status: 'published', updated_at: nowISO() }).eq('id', listingId);
    await logAudit(ctx, 'listing.auto_status', 'listings', listingId, {
      title: listing.title,
      from: 'reserved',
      to: 'published',
    });
  }
}

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'agent', 'accountant', 'viewer'], 'Your role does not have access to reservations and sales.');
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
    if (!RESERVABLE_LISTING_STATUSES.includes(listing.status)) {
      throw badRequest(
        ['draft', 'pending'].includes(listing.status)
          ? 'This listing is not published yet. Publish it (via Approvals) before logging a sale or reservation.'
          : `This listing is ${listing.status} and cannot be reserved. Choose another listing.`,
      );
    }
    if (body.status !== undefined && body.status !== '' && !['reserved', 'active'].includes(body.status)) {
      throw badRequest('A new reservation starts as Reserved or Active. It completes automatically once fully paid.');
    }
    const status = body.status === 'active' ? 'active' : 'reserved';
    await assertOneOffAvailable(listing);
    const start_date = body.start_date ? String(body.start_date) : null;
    const dated = listing.type === 'stay' || listing.type === 'car';
    // Sales (land / house) use start_date as the agreement / payment-plan start date and have no end date.
    const end_date = dated && body.end_date ? String(body.end_date) : null;
    if (dated && (!start_date || !end_date)) {
      throw badRequest(listing.type === 'stay' ? 'Check-in and check-out dates are required.' : 'Pickup and return dates are required.');
    }
    if ((start_date && !isDate(start_date)) || (end_date && !isDate(end_date))) throw badRequest('Enter valid start and end dates.');
    if (start_date && end_date && daysBetween(start_date, end_date) <= 0) throw badRequest('The end date must be after the start date.');
    await validateReservationDates(listing, { start_date, end_date, status });

    const discount = num(body.discount, 'Discount', { min: 0 }) ?? 0;
    const subtotal = computedSubtotal(listing, start_date, end_date);
    const agreed = body.total === '' || body.total === undefined ? null : num(body.total, 'Agreed total', { min: 0 });
    const total = computedTotal(listing, start_date, end_date, agreed, discount);
    const instalmentMonths = num(body.instalment_months, 'Instalment months', { min: 0, max: 120, integer: true }) ?? 0;
    const commissionRate =
      body.commission_rate === '' || body.commission_rate === undefined || body.commission_rate === null
        ? defaultCommissionRate(listing.type)
        : num(body.commission_rate, 'Commission rate', { min: 0, max: 50 });

    const depositAmount = num(body.deposit_amount, 'Initial deposit', { min: 0 }) ?? 0;
    if (depositAmount > total + 0.5) {
      throw badRequest(`Initial deposit (${fmtMoney(depositAmount)}) cannot exceed the agreed total (${fmtMoney(total)}).`);
    }

    let agentId = ctx.role === 'agent' ? ctx.staffId : client.agent_id ?? ctx.staffId;
    if (ctx.role !== 'agent' && body.agent_id) {
      const { data: agentRow } = await supabase.from('staff').select('id, status').eq('id', Number(body.agent_id)).maybeSingle();
      if (!agentRow || agentRow.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
      agentId = agentRow.id;
    }

    const row = {
      ref: await nextRef(),
      client_id: clientId,
      listing_id: listingId,
      agent_id: agentId,
      start_date,
      end_date,
      subtotal,
      discount,
      total,
      instalment_months: instalmentMonths || null,
      commission_rate: commissionRate,
      payment_plan: text(body.payment_plan, 'Payment plan', { max: 600 }),
      status,
      notes: text(body.notes, 'Notes', { max: 2000 }),
    };
    const depositStatus = canConfirmPayments(ctx) ? 'received' : 'pending';
    const paidDate = body.paid_date && isDate(String(body.paid_date)) ? String(body.paid_date) : todayISO();
    if (depositAmount > 0 && paidDate > addDays(todayISO(), 1)) throw badRequest('The deposit date cannot be in the future.');

    const { data, error } = await supabase.from('reservations').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'reservation.created', 'reservations', data.id, { ref: data.ref, listing_id: listingId, client_id: clientId, total, discount });

    if (depositAmount > 0) {
      const method = text(body.deposit_method, 'Deposit method', { max: 40 }) || 'M-Pesa';
      const reference = text(body.deposit_reference, 'Deposit reference', { max: 80 });
      const { data: paymentRow, error: payErr } = await supabase
        .from('payments')
        .insert({
          reservation_id: data.id,
          client_id: clientId,
          amount: depositAmount,
          method,
          purpose: depositAmount >= total - 0.5 ? 'full payment' : 'deposit',
          status: depositStatus,
          reference,
          paid_date: paidDate,
          recorded_by: ctx.staffId,
          notes: 'Initial payment recorded with reservation.',
        })
        .select('*')
        .single();
      if (payErr) throw payErr;
      await logAudit(ctx, 'payment.recorded', 'payments', paymentRow.id, {
        reservation_id: data.id,
        amount: depositAmount,
        method,
        reference,
        status: depositStatus,
      });
      if (depositStatus === 'pending') {
        const confirmers = (await paymentConfirmerIds()).filter((id) => id !== ctx.staffId);
        await notify(confirmers, 'payment', `${ctx.profile.name} logged a ${fmtMoney(depositAmount)} deposit on ${data.ref}. It is pending your confirmation.`, '/portal/payments?status=pending');
      }
    }

    await syncReservationAndListingState(data.id, ctx);

    if (ctx.role === 'agent') {
      await notifyAdmins('reservation', `${ctx.profile.name} created reservation ${data.ref} for "${listing.title}" (${fmtMoney(total)}).`, '/portal/reservations');
    }
    const { data: refreshed } = await supabase.from('reservations').select('*').eq('id', data.id).single();
    return res.status(201).json((await enrichReservations([refreshed || data]))[0]);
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

    const status = body.status !== undefined && body.status !== '' ? body.status : existing.status;
    if (!RESERVATION_STATUSES.includes(status)) throw badRequest('Choose a valid reservation status.');
    const dated = listing.type === 'stay' || listing.type === 'car';
    const start_date = body.start_date !== undefined ? (body.start_date ? String(body.start_date) : null) : existing.start_date;
    const end_date = !dated ? null : body.end_date !== undefined ? (body.end_date ? String(body.end_date) : null) : existing.end_date;
    if ((start_date && !isDate(start_date)) || (end_date && !isDate(end_date))) throw badRequest('Enter valid start and end dates.');
    const paidSoFar = await receivedTotal(id);
    if (status !== existing.status) {
      if (existing.status === 'cancelled') {
        if (!RESERVABLE_LISTING_STATUSES.includes(listing.status)) {
          throw badRequest(`This listing is now ${listing.status}. The cancelled reservation cannot be reopened.`);
        }
        await assertOneOffAvailable(listing, id);
      }
      if (status === 'completed' && paidSoFar < Number(existing.total || 0) - 0.5) {
        throw badRequest('A reservation completes automatically once received payments cover the agreed total. Record or confirm the outstanding payments first.');
      }
    }
    if ((listing.type === 'stay' || listing.type === 'car') && (!start_date || !end_date)) {
      throw badRequest('This reservation needs both a start and an end date.');
    }
    await validateReservationDates(listing, { start_date, end_date, status }, id);

    const discount = body.discount !== undefined ? (num(body.discount, 'Discount', { min: 0 }) ?? 0) : Number(existing.discount || 0);
    const subtotal = computedSubtotal(listing, start_date, end_date);
    let total = Number(existing.total || 0);
    if (body.total !== undefined) {
      const agreed = body.total === '' || body.total === null ? null : num(body.total, 'Agreed total', { min: 0 });
      total = computedTotal(listing, start_date, end_date, agreed, discount);
    } else if (start_date !== existing.start_date || end_date !== existing.end_date || body.discount !== undefined) {
      total = computedTotal(listing, start_date, end_date, null, discount);
    }

    if (total < paidSoFar - 0.5) {
      throw badRequest(`The agreed total cannot be less than the ${fmtMoney(paidSoFar)} already received. Void a payment first if it was recorded in error.`);
    }

    const instalmentMonths =
      body.instalment_months !== undefined
        ? num(body.instalment_months, 'Instalment months', { min: 0, max: 120, integer: true }) ?? null
        : existing.instalment_months ?? null;
    const commissionRate =
      body.commission_rate !== undefined
        ? body.commission_rate === '' || body.commission_rate === null
          ? defaultCommissionRate(listing.type)
          : num(body.commission_rate, 'Commission rate', { min: 0, max: 50 })
        : existing.commission_rate ?? defaultCommissionRate(listing.type);

    let nextAgentId = existing.agent_id;
    if (ctx.role !== 'agent' && body.agent_id !== undefined && body.agent_id !== '' && body.agent_id !== null) {
      const candidateId = Number(body.agent_id);
      if (candidateId !== existing.agent_id) {
        const { data: agentRow } = await supabase.from('staff').select('id, status').eq('id', candidateId).maybeSingle();
        if (!agentRow || agentRow.status !== 'active') throw badRequest('Choose an active staff member as the assigned agent.');
        nextAgentId = agentRow.id;
      }
    }

    const patch = {
      agent_id: nextAgentId,
      status,
      start_date,
      end_date,
      subtotal,
      discount,
      total,
      instalment_months: instalmentMonths || null,
      commission_rate: commissionRate,
      payment_plan: body.payment_plan !== undefined ? text(body.payment_plan, 'Payment plan', { max: 600 }) : existing.payment_plan,
      notes: body.notes !== undefined ? text(body.notes, 'Notes', { max: 2000 }) : existing.notes,
    };
    const { data: updated, error: updateError } = await supabase.from('reservations').update(patch).eq('id', id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, status !== existing.status ? 'reservation.status_changed' : 'reservation.updated', 'reservations', id, {
      ref: existing.ref, from: existing.status, to: status, total, discount,
    });
    await syncReservationAndListingState(id, ctx);
    const { data: refreshed } = await supabase.from('reservations').select('*').eq('id', id).single();
    return (await enrichReservations([refreshed || updated]))[0];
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
      throw conflict(`This reservation has ${count} payment${count > 1 ? 's' : ''} recorded (including voided ones). Payments are kept for the financial record, so cancel the reservation instead.`);
    }
    await supabase.from('reservations').delete().eq('id', id);
    await logAudit(ctx, 'reservation.deleted', 'reservations', id, { ref: existing.ref });
    await releaseListingIfUnused(existing.listing_id, ctx);
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
