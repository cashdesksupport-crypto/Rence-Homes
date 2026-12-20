import {
  supabase, withHandler, authenticate, applyScope, enrichReservations, fleetAlerts, todayISO, addDays, dateOnly, clientScopeLimited,
  canConfirmPayments,
} from './helpers.js';

export default withHandler(async (req) => {
  const ctx = await authenticate(req);
  const today = todayISO();

  const [listings, enquiries, clients, reservationsRaw, viewings, payments, staffRows, activity] = await Promise.all([
    applyScope(supabase.from('listings').select('*'), ctx),
    applyScope(supabase.from('enquiries').select('*'), ctx),
    clientScopeLimited(ctx)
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
  const pendingPaymentRows = (payments.data || []).filter((p) => p.status === 'pending');
  const reservations = await enrichReservations(reservationRows);

  const activeReservations = reservations.filter((r) => r.status !== 'cancelled');
  const collected = paymentRows.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const agreedTotal = activeReservations.reduce((sum, r) => sum + Number(r.total || 0), 0);
  const reservedValue = activeReservations.filter((r) => ['reserved', 'active'].includes(r.status)).reduce((sum, r) => sum + Number(r.total || 0), 0);
  const outstanding = activeReservations.reduce((sum, r) => sum + Number(r.balance || 0), 0);
  const collectionRate = agreedTotal > 0 ? Math.min(100, Math.round((collected / agreedTotal) * 100)) : 0;
  const commissionEarned = activeReservations.reduce((sum, r) => sum + Number(r.commission_earned || 0), 0);
  const netRevenue = Math.max(0, collected - commissionEarned);
  const expectedMonthlyInstalments = activeReservations.reduce((sum, r) => sum + Number(r.monthly_instalment || 0), 0);
  const closedSales = activeReservations.filter((r) => r.status === 'completed').length;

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

  // Overdue: instalment plans in arrears, stays/hires past their end date with a balance,
  // and one-off sales without a plan still unpaid 30 days after the reservation.
  const isOverdue = (r) => {
    if (!(r.balance > 0) || !['reserved', 'active'].includes(r.status)) return false;
    if (r.instalment_months) return Boolean(r.overdue);
    if (r.end_date) return r.end_date < today;
    const start = r.start_date || dateOnly(r.created_at);
    const due = start ? addDays(start, 30) : null;
    return Boolean(due && due < today);
  };
  const overdueAll = activeReservations.filter(isOverdue);
  const overdue = [...overdueAll]
    .sort((a, b) => (b.days_overdue || 0) - (a.days_overdue || 0) || (a.created_at < b.created_at ? -1 : 1))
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
    const activeAgentRes = agentReservations.filter((r) => r.status !== 'cancelled');
    const agentReservationIds = new Set(agentReservations.map((r) => r.id));
    const agentAgreed = activeAgentRes.reduce((sum, r) => sum + Number(r.total || 0), 0);
    const agentCollected = paymentRows.filter((p) => agentReservationIds.has(p.reservation_id)).reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const agentCommission = activeAgentRes.reduce((sum, r) => sum + Number(r.commission_earned || 0), 0);
    return {
      id: agent.id,
      name: agent.name,
      listings: listingRows.filter((l) => l.agent_id === agent.id).length,
      clients: (clients.data || []).filter((c) => c.agent_id === agent.id).length,
      reservations: agentReservations.length,
      reservation_value: agentAgreed,
      collected: agentCollected,
      commission_earned: agentCommission,
      collection_rate: agentAgreed > 0 ? Math.min(100, Math.round((agentCollected / agentAgreed) * 100)) : 0,
    };
  });

  const isCaretaker = ctx.role === 'caretaker';
  const showFinancials = ctx.role !== 'caretaker';
  const showEnquiries = ['dev', 'admin', 'manager', 'agent'].includes(ctx.role);
  const showClients = ['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer'].includes(ctx.role);
  const showViewings = ['dev', 'admin', 'manager', 'agent', 'caretaker'].includes(ctx.role);

  const sanitizedToday = isCaretaker
    ? todayItems.map((r) => ({
        ...r,
        client_name: 'Booked Guest',
        client_phone: null,
        total: 0,
        paid: 0,
        balance: 0,
      }))
    : todayItems;

  const filteredActivity = isCaretaker
    ? (activity.data || []).filter((a) => ['listings', 'viewings'].includes(a.entity) && a.action !== 'listing.price_changed')
    : ctx.role === 'accountant'
      ? (activity.data || []).filter((a) => ['reservations', 'payments', 'clients'].includes(a.entity))
      : activity.data || [];

  return {
    role: ctx.role,
    kpis: {
      active_listings: listingRows.filter((l) => l.status === 'published').length,
      pending_approvals: ['dev', 'admin', 'manager', 'agent'].includes(ctx.role) ? listingRows.filter((l) => l.status === 'pending').length : 0,
      new_enquiries: showEnquiries ? enquiryRows.filter((e) => e.status === 'new').length : 0,
      clients: showClients ? (clients.data || []).length : 0,
      upcoming_viewings: showViewings ? (viewings.data || []).filter((v) => v.date >= today && ['scheduled', 'confirmed'].includes(v.status)).length : 0,
      reserved_value: showFinancials ? reservedValue : 0,
      agreed_total: showFinancials ? agreedTotal : 0,
      collected: showFinancials ? collected : 0,
      outstanding: showFinancials ? outstanding : 0,
      collection_rate: showFinancials ? collectionRate : 0,
      commission_earned: showFinancials ? commissionEarned : 0,
      net_revenue: showFinancials ? netRevenue : 0,
      expected_monthly_instalments: showFinancials ? expectedMonthlyInstalments : 0,
      closed_sales: showFinancials ? closedSales : 0,
      overdue_count: showFinancials ? overdueAll.length : 0,
      overdue_arrears: showFinancials ? overdueAll.reduce((s, r) => s + Number(r.arrears || r.balance || 0), 0) : 0,
      pending_payments: showFinancials ? pendingPaymentRows.length : 0,
      pending_payments_value: showFinancials ? pendingPaymentRows.reduce((s, p) => s + Number(p.amount || 0), 0) : 0,
      can_confirm_payments: canConfirmPayments(ctx),
    },
    today: sanitizedToday,
    alerts: ['dev', 'admin', 'manager', 'agent', 'caretaker'].includes(ctx.role) ? alerts : [],
    data_gaps: ['dev', 'admin', 'manager', 'agent', 'caretaker'].includes(ctx.role) ? data_gaps.slice(0, 8) : [],
    overdue: showFinancials ? overdue : [],
    income: showFinancials ? income : [],
    agents: showFinancials ? agents : [],
    activity: filteredActivity,
  };
});
