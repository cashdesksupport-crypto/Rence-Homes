import {
  supabase, withHandler, authenticate, requireRoles, requirePaymentWrite, assertOwns, enrichPayments, syncReservationAndListingState,
  logAudit, notifyAdmins, badRequest, notFound, text, num, isDate, fmtMoney,
} from './helpers.js';

export const PAYMENT_METHODS = ['M-Pesa', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'];
const PURPOSES = ['deposit', 'balance', 'full payment', 'other'];

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'agent', 'accountant', 'viewer'], 'Your role does not have access to payments.');
    let query = supabase.from('payments').select('*');
    if (ctx.role === 'agent') {
      const { data: own, error } = await supabase.from('reservations').select('id').eq('agent_id', ctx.staffId);
      if (error) throw error;
      const ids = (own || []).map((r) => r.id);
      if (!ids.length) return [];
      query = query.in('reservation_id', ids);
    }
    const { data, error } = await query.order('paid_date', { ascending: false }).order('id', { ascending: false });
    if (error) throw error;
    return enrichPayments(data);
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requirePaymentWrite(ctx);
    const body = req.body || {};
    const reservationId = Number(body.reservation_id);
    const { data: reservation, error } = await supabase.from('reservations').select('*').eq('id', reservationId).maybeSingle();
    if (error) throw error;
    if (!reservation) throw notFound('Choose a reservation for this payment.');
    assertOwns(ctx, reservation, 'reservation');
    if (reservation.status === 'cancelled') throw badRequest('This reservation is cancelled. Payments cannot be recorded against it.');

    const amount = num(body.amount, 'Amount', { min: 1, required: true });
    const method = PAYMENT_METHODS.includes(body.method) ? body.method : 'M-Pesa';
    const purpose = PURPOSES.includes(body.purpose) ? body.purpose : 'other';
    const status = body.status === 'pending' ? 'pending' : 'received';
    const paid_date = body.paid_date ? String(body.paid_date) : new Date().toISOString().slice(0, 10);
    if (!isDate(paid_date)) throw badRequest('Choose a valid payment date.');

    if (status === 'received') {
      const { data: existing, error: sumError } = await supabase.from('payments').select('amount').eq('reservation_id', reservationId).eq('status', 'received');
      if (sumError) throw sumError;
      const paid = (existing || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const total = Number(reservation.total || 0);
      if (paid + amount > total + 0.5) {
        throw badRequest(
          `This payment of ${fmtMoney(amount)} would exceed the agreed total of ${fmtMoney(total)}. The balance is ${fmtMoney(Math.max(0, total - paid))}.`,
        );
      }
    }

    const row = {
      reservation_id: reservationId,
      client_id: reservation.client_id,
      amount,
      method,
      purpose,
      status,
      reference: text(body.reference, 'Reference', { max: 80 }),
      paid_date,
      recorded_by: ctx.staffId,
      notes: text(body.notes, 'Notes', { max: 1000 }),
    };
    const { data, error: insertError } = await supabase.from('payments').insert(row).select('*').single();
    if (insertError) throw insertError;
    await logAudit(ctx, 'payment.recorded', 'payments', data.id, { reservation_id: reservationId, amount, method, reference: row.reference });

    await syncReservationAndListingState(reservationId, ctx);

    if (ctx.role === 'agent') {
      await notifyAdmins('payment', `${ctx.profile.name} recorded a ${method} payment of ${fmtMoney(amount)} on ${reservation.ref}.`, '/portal/payments');
    }
    return res.status(201).json((await enrichPayments([data]))[0]);
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'accountant'], 'Only an Administrator, Manager or Accountant can delete payments.');
    const id = Number(req.body?.id);
    const { data: existing } = await supabase.from('payments').select('*').eq('id', id).maybeSingle();
    if (!existing) throw notFound('That payment no longer exists.');
    await supabase.from('payments').delete().eq('id', id);
    await logAudit(ctx, 'payment.deleted', 'payments', id, { amount: existing.amount, method: existing.method, reservation_id: existing.reservation_id });
    if (existing.reservation_id) {
      await syncReservationAndListingState(existing.reservation_id, ctx);
    }
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
