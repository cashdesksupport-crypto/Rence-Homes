import {
  supabase, withHandler, authenticate, requireRoles, applyScope, enrichReservations, fleetAlerts, staffMap, todayISO, addDays,
  clientScopeLimited,
} from './helpers.js';

export default withHandler(async (req) => {
  const ctx = await authenticate(req);
  requireRoles(ctx, ['admin', 'manager', 'agent', 'accountant', 'viewer'], 'Your role does not have access to financial and sales reports.');
  const today = todayISO();

  const reservationIdsPromise = applyScope(
    supabase.from('reservations').select('id, agent_id, client_id, listing_id, status, subtotal, discount, total, instalment_months, commission_rate, start_date, end_date, created_at, ref, payment_plan, notes'),
    ctx,
  );
  const [listings, enquiries, clients, viewings, reservationResult, staff] = await Promise.all([
    applyScope(supabase.from('listings').select('*'), ctx),
    applyScope(supabase.from('enquiries').select('*'), ctx),
    clientScopeLimited(ctx)
      ? supabase.from('clients').select('*').eq('agent_id', ctx.staffId)
      : supabase.from('clients').select('*'),
    applyScope(supabase.from('viewings').select('*'), ctx),
    reservationIdsPromise,
    staffMap(),
  ]);

  const reservationRows = reservationResult.data || [];
  const reservationIds = reservationRows.map((r) => r.id);
  let payments = [];
  if (reservationIds.length) {
    const { data } = await supabase.from('payments').select('*').in('reservation_id', reservationIds);
    payments = data || [];
  }
  const reservations = await enrichReservations(reservationRows);
  const received = payments.filter((p) => p.status === 'received');
  const pending = payments.filter((p) => p.status === 'pending');
  const voided = payments.filter((p) => p.status === 'voided');

  const listingRows = listings.data || [];
  const byType = {};
  for (const type of ['land', 'house', 'stay', 'car']) {
    const rows = listingRows.filter((l) => l.type === type);
    byType[type] = {
      total: rows.length,
      published: rows.filter((l) => l.status === 'published').length,
      pending: rows.filter((l) => l.status === 'pending').length,
      sold: rows.filter((l) => l.status === 'sold').length,
      reserved_value: reservations.filter((r) => r.listing_type === type && r.status !== 'cancelled').reduce((s, r) => s + Number(r.total || 0), 0),
      collected: received.filter((p) => reservations.find((r) => r.id === p.reservation_id)?.listing_type === type).reduce((s, p) => s + Number(p.amount || 0), 0),
    };
  }
  const byStatus = {};
  for (const l of listingRows) byStatus[l.status] = (byStatus[l.status] || 0) + 1;

  const enquiriesByStatus = {};
  for (const e of enquiries.data || []) enquiriesByStatus[e.status] = (enquiriesByStatus[e.status] || 0) + 1;
  const won = enquiriesByStatus.won || 0;
  const lost = enquiriesByStatus.lost || 0;

  const viewingsByStatus = {};
  for (const v of viewings.data || []) viewingsByStatus[v.status] = (viewingsByStatus[v.status] || 0) + 1;

  const reservationsByStatus = {};
  for (const r of reservations) reservationsByStatus[r.status] = (reservationsByStatus[r.status] || 0) + 1;

  const paymentsByMethod = {};
  for (const p of received) {
    paymentsByMethod[p.method] = paymentsByMethod[p.method] || { count: 0, total: 0 };
    paymentsByMethod[p.method].count += 1;
    paymentsByMethod[p.method].total += Number(p.amount || 0);
  }

  const since = addDays(today, -364);
  const revenueByMonth = {};
  const revenueByType = {};
  for (const p of received) {
    if (p.paid_date < since) continue;
    const month = p.paid_date.slice(0, 7);
    const type = reservations.find((r) => r.id === p.reservation_id)?.listing_type || 'land';
    revenueByMonth[month] = (revenueByMonth[month] || 0) + Number(p.amount || 0);
    revenueByType[type] = (revenueByType[type] || 0) + Number(p.amount || 0);
  }

  const agents = Object.values(staff)
    .filter((s) => s.role === 'agent' && (ctx.role !== 'agent' || s.id === ctx.staffId))
    .map((agent) => {
      const agentRes = reservations.filter((r) => r.agent_id === agent.id);
      const activeAgentRes = agentRes.filter((r) => r.status !== 'cancelled');
      const ids = new Set(agentRes.map((r) => r.id));
      const agentEnquiries = (enquiries.data || []).filter((e) => e.agent_id === agent.id);
      const reservationValue = activeAgentRes.reduce((s, r) => s + Number(r.total || 0), 0);
      const collected = received.filter((p) => ids.has(p.reservation_id)).reduce((s, p) => s + Number(p.amount || 0), 0);
      const commissionEarned = activeAgentRes.reduce((s, r) => s + Number(r.commission_earned || 0), 0);
      return {
        id: agent.id,
        name: agent.name,
        listings: listingRows.filter((l) => l.agent_id === agent.id).length,
        published: listingRows.filter((l) => l.agent_id === agent.id && l.status === 'published').length,
        clients: (clients.data || []).filter((c) => c.agent_id === agent.id).length,
        enquiries: agentEnquiries.length,
        won: agentEnquiries.filter((e) => e.status === 'won').length,
        reservations: agentRes.length,
        reservation_value: reservationValue,
        collected,
        commission_earned: commissionEarned,
        collection_rate: reservationValue > 0 ? Math.min(100, Math.round((collected / reservationValue) * 100)) : 0,
      };
    });

  const cars = listingRows.filter((l) => l.type === 'car');
  const fleet = cars.map((car) => {
    const carAlerts = fleetAlerts([car], today);
    return {
      id: car.id,
      title: car.title,
      reg_no: car.reg_no,
      status: car.status,
      insurance_expiry: car.insurance_expiry,
      next_service_date: car.next_service_date,
      current_mileage: car.current_mileage,
      next_service_mileage: car.next_service_mileage,
      driver_licence_expiry: car.driver_licence_expiry,
      compliance: carAlerts.length === 0 ? 'compliant' : carAlerts.some((a) => a.level === 'red') ? 'red' : 'amber',
      alerts: carAlerts,
      hires: reservations.filter((r) => r.listing_id === car.id && r.status !== 'cancelled').length,
    };
  });

  const activeReservations = reservations.filter((r) => r.status !== 'cancelled');
  const reservationValue = activeReservations.reduce((s, r) => s + Number(r.total || 0), 0);
  const collectedTotal = received.reduce((s, p) => s + Number(p.amount || 0), 0);
  const outstandingTotal = activeReservations.reduce((s, r) => s + Number(r.balance || 0), 0);
  const commissionEarned = activeReservations.reduce((s, r) => s + Number(r.commission_earned || 0), 0);
  const netRevenue = Math.max(0, collectedTotal - commissionEarned);
  const collectionRate = reservationValue > 0 ? Math.min(100, Math.round((collectedTotal / reservationValue) * 100)) : 0;
  const avgDealValue = activeReservations.length ? Math.round(reservationValue / activeReservations.length) : 0;
  const expectedMonthlyInstalments = activeReservations.reduce((s, r) => s + Number(r.monthly_instalment || 0), 0);

  return {
    generated_at: new Date().toISOString(),
    totals: {
      listings: listingRows.length,
      published: listingRows.filter((l) => l.status === 'published').length,
      sold: listingRows.filter((l) => l.status === 'sold').length,
      sold_value: listingRows.filter((l) => l.status === 'sold').reduce((s, l) => s + Number(l.price || 0), 0),
      enquiries: (enquiries.data || []).length,
      clients: (clients.data || []).length,
      viewings: (viewings.data || []).length,
      reservations: reservations.length,
      closed_sales: activeReservations.filter((r) => r.status === 'completed').length,
      reservation_value: reservationValue,
      collected: collectedTotal,
      outstanding: outstandingTotal,
      collection_rate: collectionRate,
      commission_earned: commissionEarned,
      net_revenue: netRevenue,
      avg_deal_value: avgDealValue,
      expected_monthly_instalments: expectedMonthlyInstalments,
      pending_payments: pending.length,
      pending_payments_value: pending.reduce((s, p) => s + Number(p.amount || 0), 0),
      voided_payments: voided.length,
      voided_payments_value: voided.reduce((s, p) => s + Number(p.amount || 0), 0),
      overdue_instalment_plans: activeReservations.filter((r) => r.overdue).length,
      instalment_arrears: activeReservations.reduce((s, r) => s + Number(r.arrears || 0), 0),
    },
    listings_by_type: byType,
    listings_by_status: byStatus,
    enquiries_by_status: enquiriesByStatus,
    viewings_by_status: viewingsByStatus,
    reservations_by_status: reservationsByStatus,
    payments_by_method: paymentsByMethod,
    revenue_by_month: Object.entries(revenueByMonth)
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    revenue_by_type: revenueByType,
    enquiry_conversion: {
      total: (enquiries.data || []).length,
      won,
      lost,
      open: (enquiries.data || []).length - won - lost,
      rate: (enquiries.data || []).length ? Math.round((won / (enquiries.data || []).length) * 100) : 0,
    },
    agents,
    fleet,
    outstanding_balances: reservations.filter((r) => r.balance > 0 && r.status !== 'cancelled').sort((a, b) => b.balance - a.balance),
  };
});
