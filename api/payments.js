import {
  supabase, withHandler, authenticate, requireRoles, requirePaymentWrite, requirePaymentConfirm, canConfirmPayments, assertOwns,
  enrichPayments, syncReservationAndListingState, logAudit, notify, paymentConfirmerIds, badRequest, forbidden, notFound, text, num,
  isDate, todayISO, addDays, fmtMoney, HttpError,
} from './helpers.js';

export const PAYMENT_METHODS = ['M-Pesa', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'];
const PURPOSES = ['deposit', 'instalment', 'balance', 'full payment', 'other'];
export const PAYMENT_STATUSES = ['pending', 'received', 'voided'];

/**
 * Financial integrity rules
 * - Payments are never hard-deleted. A wrong or reversed payment is VOIDED with a reason; the row,
 *   its amount and an audit entry stay for reconciliation. Voided payments never count as paid.
 * - Agents may only record payments as `pending`. A Manager, Administrator, Accountant (or Dev)
 *   confirms them to `received`, which is what moves balances, reservation and listing status.
 */

async function receivedTotal(reservationId) {
  const { data, error } = await supabase.from('payments').select('amount').eq('reservation_id', reservationId).eq('status', 'received');
  if (error) throw error;
  return (data || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

async function loadPaymentWithReservation(ctx, id) {
  if (!Number.isInteger(id) || id <= 0) throw badRequest('Payment id is required.');
  const { data: payment, error } = await supabase.from('payments').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!payment) throw notFound('That payment no longer exists.');
  const { data: reservation } = await supabase.from('reservations').select('*').eq('id', payment.reservation_id).maybeSingle();
  if (!reservation) throw notFound('The reservation linked to this payment no longer exists.');
  assertOwns(ctx, reservation, 'reservation');
  return { payment, reservation };
}

async function confirmPayment(ctx, payment, reservation) {
  requirePaymentConfirm(ctx);
  if (payment.status === 'received') throw badRequest('This payment is already confirmed as received.');
  if (payment.status !== 'pending') throw badRequest('Only pending payments can be confirmed.');
  if (reservation.status === 'cancelled') {
    throw badRequest(`${reservation.ref} is cancelled. Void this pending payment instead of confirming it.`);
  }
  const alreadyPaid = await receivedTotal(payment.reservation_id);
  const total = Number(reservation.total || 0);
  if (alreadyPaid + Number(payment.amount || 0) > total + 0.5) {
    throw badRequest(
      `Confirming ${fmtMoney(payment.amount)} would exceed the agreed total of ${fmtMoney(total)}. Current balance is ${fmtMoney(Math.max(0, total - alreadyPaid))}.`,
    );
  }
  const { data: updated, error } = await supabase.from('payments').update({ status: 'received' }).eq('id', payment.id).select('*').single();
  if (error) throw error;
  await logAudit(ctx, 'payment.confirmed', 'payments', payment.id, {
    ref: reservation.ref,
    reservation_id: payment.reservation_id,
    amount: Number(payment.amount),
    method: payment.method,
    reference: payment.reference,
    from: 'pending',
    to: 'received',
    recorded_by: payment.recorded_by,
  });
  if (payment.recorded_by && payment.recorded_by !== ctx.staffId) {
    await notify([payment.recorded_by], 'payment', `${ctx.profile.name} confirmed the ${fmtMoney(payment.amount)} payment on ${reservation.ref}.`, '/portal/payments');
  }
  return updated;
}

async function voidPayment(ctx, payment, reservation, rawReason) {
  requirePaymentConfirm(ctx);
  if (payment.status === 'voided') throw badRequest('This payment has already been voided.');
  const reason = text(rawReason, 'Reason', { required: true, max: 300 });
  if (reason.length < 3) throw badRequest('Give a short reason for voiding this payment (at least 3 characters).');
  const stamp = `[Voided ${todayISO()} by ${ctx.profile.name}: ${reason}]`;
  const notes = payment.notes ? `${payment.notes}\n${stamp}` : stamp;
  const { data: updated, error } = await supabase.from('payments').update({ status: 'voided', notes }).eq('id', payment.id).select('*').single();
  if (error) throw error;
  await logAudit(ctx, 'payment.voided', 'payments', payment.id, {
    ref: reservation.ref,
    reservation_id: payment.reservation_id,
    amount: Number(payment.amount),
    method: payment.method,
    reference: payment.reference,
    from: payment.status,
    to: 'voided',
    reason,
  });
  if (payment.recorded_by && payment.recorded_by !== ctx.staffId) {
    await notify([payment.recorded_by], 'payment', `${ctx.profile.name} voided the ${fmtMoney(payment.amount)} payment on ${reservation.ref}: ${reason}`, '/portal/payments');
  }
  return updated;
}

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
    if (req.query.status && PAYMENT_STATUSES.includes(String(req.query.status))) query = query.eq('status', String(req.query.status));
    if (req.query.reservation_id) query = query.eq('reservation_id', Number(req.query.reservation_id));
    const { data, error } = await query.order('paid_date', { ascending: false }).order('id', { ascending: false });
    if (error) throw error;
    return enrichPayments(data);
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requirePaymentWrite(ctx);
    const body = req.body || {};
    const reservationId = Number(body.reservation_id);
    if (!Number.isInteger(reservationId) || reservationId <= 0) throw badRequest('Choose a reservation for this payment.');
    const { data: reservation, error } = await supabase.from('reservations').select('*').eq('id', reservationId).maybeSingle();
    if (error) throw error;
    if (!reservation) throw notFound('Choose a reservation for this payment.');
    assertOwns(ctx, reservation, 'reservation');
    if (reservation.status === 'cancelled') throw badRequest('This reservation is cancelled. Payments cannot be recorded against it.');

    const amount = num(body.amount, 'Amount', { min: 1, required: true });
    const method = PAYMENT_METHODS.includes(body.method) ? body.method : 'M-Pesa';
    const purpose = PURPOSES.includes(body.purpose) ? body.purpose : 'other';
    // Agents can only log a payment as pending; a confirmer marks it received.
    const requested = body.status === 'pending' ? 'pending' : 'received';
    const status = canConfirmPayments(ctx) ? requested : 'pending';
    const paid_date = body.paid_date ? String(body.paid_date) : todayISO();
    if (!isDate(paid_date)) throw badRequest('Choose a valid payment date.');
    if (paid_date > addDays(todayISO(), 1)) throw badRequest('The payment date cannot be in the future.');
    const reference = text(body.reference, 'Reference', { max: 80 });
    if (method !== 'Cash' && !reference && status === 'pending' && ctx.role === 'agent') {
      throw badRequest('Add the transaction reference (M-Pesa code, bank or cheque number) so the payment can be verified.');
    }

    const paid = await receivedTotal(reservationId);
    const total = Number(reservation.total || 0);
    if (paid + amount > total + 0.5) {
      throw badRequest(
        `This payment of ${fmtMoney(amount)} would exceed the agreed total of ${fmtMoney(total)}. The balance is ${fmtMoney(Math.max(0, total - paid))}.`,
      );
    }

    const row = {
      reservation_id: reservationId,
      client_id: reservation.client_id,
      amount,
      method,
      purpose,
      status,
      reference,
      paid_date,
      recorded_by: ctx.staffId,
      notes: text(body.notes, 'Notes', { max: 1000 }),
    };
    const { data, error: insertError } = await supabase.from('payments').insert(row).select('*').single();
    if (insertError) throw insertError;
    await logAudit(ctx, 'payment.recorded', 'payments', data.id, {
      ref: reservation.ref, reservation_id: reservationId, amount, method, reference: row.reference, status,
    });

    await syncReservationAndListingState(reservationId, ctx);

    if (status === 'pending') {
      const confirmers = (await paymentConfirmerIds()).filter((id) => id !== ctx.staffId);
      await notify(
        confirmers,
        'payment',
        `${ctx.profile.name} recorded a ${method} payment of ${fmtMoney(amount)} on ${reservation.ref}. It is pending your confirmation.`,
        '/portal/payments?status=pending',
      );
    }
    return res.status(201).json((await enrichPayments([data]))[0]);
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireRoles(ctx, ['admin', 'manager', 'accountant', 'agent'], 'Your role cannot update payments.');
    const body = req.body || {};
    const { payment, reservation } = await loadPaymentWithReservation(ctx, Number(body.id));

    // Legacy clients send { status: 'received' } to confirm.
    const action = body.action || (body.status === 'received' && payment.status === 'pending' ? 'confirm' : body.status === 'voided' ? 'void' : 'edit');

    if (action === 'confirm') {
      const updated = await confirmPayment(ctx, payment, reservation);
      await syncReservationAndListingState(payment.reservation_id, ctx);
      return (await enrichPayments([updated]))[0];
    }

    if (action === 'void') {
      const updated = await voidPayment(ctx, payment, reservation, body.reason);
      await syncReservationAndListingState(payment.reservation_id, ctx);
      return (await enrichPayments([updated]))[0];
    }

    if (action !== 'edit') throw badRequest('Unknown payment action.');
    if (body.status !== undefined && body.status !== payment.status) {
      throw badRequest('Use Confirm to mark a pending payment received, or Void (with a reason) to reverse a payment.');
    }
    if (payment.status === 'voided') throw badRequest('Voided payments cannot be edited.');
    if (ctx.role === 'agent' && payment.status !== 'pending') {
      throw forbidden('Confirmed payments can only be corrected by an Administrator, Manager or Accountant.');
    }
    const patch = {};
    if (body.reference !== undefined) patch.reference = text(body.reference, 'Reference', { max: 80 });
    if (body.notes !== undefined) patch.notes = text(body.notes, 'Notes', { max: 1000 });
    if (!Object.keys(patch).length) throw badRequest('Nothing to update.');

    const { data: updated, error: updateError } = await supabase.from('payments').update(patch).eq('id', payment.id).select('*').single();
    if (updateError) throw updateError;
    await logAudit(ctx, 'payment.updated', 'payments', payment.id, {
      ref: reservation.ref,
      reservation_id: payment.reservation_id,
      amount: Number(payment.amount),
      ...(patch.reference !== undefined ? { reference: { from: payment.reference, to: patch.reference } } : {}),
      ...(patch.notes !== undefined ? { notes_changed: true } : {}),
    });
    return (await enrichPayments([updated]))[0];
  }

  if (req.method === 'DELETE') {
    await authenticate(req);
    throw new HttpError(405, 'Payments cannot be deleted. Void the payment with a reason instead, so the financial history is kept.');
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
