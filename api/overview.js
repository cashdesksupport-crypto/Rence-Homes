import {
  supabase, withHandler, authenticate, applyScope, enrichReservations, enrichPayments, fleetAlerts, staffMap, todayISO, addDays,
} from './helpers.js';

export default withHandler(async (req) => {
  const ctx = await authenticate(req);
  const today = todayISO();

  const [listings, enquiries, clients, reservationsRaw, viewings, payments, staffRows, activity] = await Promise.all([
    applyScope(supabase.from('listings').select('*'), ctx),
    applyScope(supabase.from('enquiries').select('*'), ctx),
    ctx.role === 'agent' || (ctx.role === 'manager' && !ctx.profile.can_view_all_clients)
      ? supabase.from('clients').select('*').eq('agent_id', ctx.staffId)
      : supabase.from('clients').select('*'),
    applyScope(supabase.from('reservations').select('*'), ctx),
    applyScope(supabase.from('viewings').select('*'), ctx),
    ctx.role === 'agent'
      ? supabase
          .from('payments')
          .select('*')
          .in(
            'reservation_id',
            (await applyScope(supabase.from('reservations').select('id'), ctx)).data?.map((r) => r.id) || [0],
          )
      : supabase.from('payments').select('*'),
    supabase.from('staff').select('id, name, role, status').eq('status', 'active'),
    ctx.role === 'agent'
      ? supabase.from('audit_logs').select('*').eq('actor_id', ctx.staffId).order('created_at', { ascending: false }).limit(10)
      : supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(12),
  ]);

  const listingRows = listings.data || [];
  const enquiryRows = enquiries.data || [];
  const reservationRows = reservationsRaw.data || [];
  const paymentRows = (payments.data || []).filter((p) => p.status === 'received');
  const reservations = await enrichReservations(reservationRows);

  const activeReservations = reservations.filter((r) => r.status !== 'cancelled');
  const collected = paymentRows.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const reservedValue = activeReservations.filter((r) => ['reserved', 'active'].includes(r.status)).reduce((sum, r) => sum + Number(r.total || 0), 0);
  const outstanding = activeReservations.reduce((sum, r) => sum + Number(r.balance || 0), 0);

  const todayItems = reservations.filter(
    (r) =>
      ['reserved', 'active'].includes(r.status) &&
      ((r.start_date && r.start_date <= today && (!r.end_date || r.end_date > today)) || (r.end_date && r.end_date === today)),
  );

  const cars = listingRows.filter((l) => l.type === 'car' && !['archived', 'sold'].includes(l.status));
  const alerts = fleetAlerts(cars, today);

  const data_gaps = listingRows
    .filter((l) => ['published', 'pending'].includes(l.status))
    .map((l) => {
      const missing = [];
      if (!(l.photos || []).length) missing.push('photo');
      if (l.lat == null || l.lng == null) missing.push('location pin');
      return { id: l.id, title: l.title, missing };
    })
    .filter((g) => g.missing.length);

  const overdue = activeReservations
    .filter((r) => r.balance > 0 && ((r.end_date && r.end_date < today) || (!r.end_date && r.created_at && addDays(r.created_at.slice(0, 10), 30) < today)))
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .slice(0, 6);

  const since = addDays(today, -170);
  const incomeMap = {};
  const listingById = Object.fromEntries(listingRows.map((l) => [l.id, l]));
  for (const p of paymentRows) {
    if (p.paid_date < since) continue;
    const month = p.paid_date.slice(0, 7);
    const res = reservationRows.find((r) => r.id === p.reservation_id);
    const type = res ? listingById[res.listing_id]?.type || 'land' : 'land';
    const key = `${month}|${type}`;
    incomeMap[key] = (incomeMap[key] || 0) + Number(p.amount || 0);
  }
  const income = Object.entries(incomeMap).map(([key, total]) => {
    const [month, type] = key.split('|');
    return { month, type, total };
  });

  const agentRows = (staffRows.data || []).filter((s) => s.role === 'agent');
  const scopedStaff = ctx.role === 'agent' ? agentRows.filter((s) => s.id === ctx.staffId) : agentRows;
  const agents = scopedStaff.map((agent) => {
    const agentReservations = reservations.filter((r) => r.agent_id === agent.id);
    const agentReservationIds = new Set(agentReservations.map((r) => r.id));
    return {
      id: agent.id,
      name: agent.name,
      listings: listingRows.filter((l) => l.agent_id === agent.id).length,
      clients: (clients.data || []).filter((c) => c.agent_id === agent.id).length,
      reservations: agentReservations.length,
      collected: paymentRows.filter((p) => agentReservationIds.has(p.reservation_id)).reduce((sum, p) => sum + Number(p.amount || 0), 0),
    };
  });

  return {
    role: ctx.role,
    kpis: {
      active_listings: listingRows.filter((l) => l.status === 'published').length,
      pending_approvals: listingRows.filter((l) => l.status === 'pending').length,
      new_enquiries: enquiryRows.filter((e) => e.status === 'new').length,
      clients: (clients.data || []).length,
      upcoming_viewings: (viewings.data || []).filter((v) => v.date >= today && ['scheduled', 'confirmed'].includes(v.status)).length,
      reserved_value: reservedValue,
      collected,
      outstanding,
    },
    today: todayItems,
    alerts,
    data_gaps: data_gaps.slice(0, 8),
    overdue,
    income,
    agents,
    activity: activity.data || [],
  };
});
