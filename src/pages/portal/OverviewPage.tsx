import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarClock, CircleDollarSign, ClipboardList, Contact, ListChecks, MapPin, MessageSquare, TrendingUp, Wallet, Image as ImageIcon, ArrowRight, UserCheck } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Overview as OverviewData } from '../../lib/types';
import { fmtKES, fmtShort, fmtDate, fmtDateTime, todayISO } from '../../lib/format';
import { Stat, Card, Spinner, ErrorState, Avatar, PageHeader } from '../../components/ui';
import { BarChart } from '../../components/portal/shared';
import { can } from '../../lib/permissions';
import { useAuth } from '../../contexts/AuthContext';

const ACTION_LABEL: Record<string, string> = {
  'listing.created': 'added a listing',
  'listing.submitted': 'submitted a listing for approval',
  'listing.updated': 'updated a listing',
  'listing.published': 'published a listing',
  'listing.returned': 'returned a listing to draft',
  'listing.price_changed': 'changed a price',
  'listing.auto_status': 'updated listing status automatically',
  'listing.deleted': 'deleted a listing',
  'client.created': 'added a client',
  'client.updated': 'updated a client',
  'client.deleted': 'deleted a client',
  'enquiry.created': 'created an enquiry',
  'enquiry.updated': 'updated an enquiry',
  'enquiry.converted': 'converted an enquiry to a client',
  'viewing.created': 'scheduled a viewing',
  'viewing.updated': 'updated a viewing',
  'reservation.created': 'created a reservation',
  'reservation.updated': 'updated a reservation',
  'reservation.status_changed': 'changed a reservation status',
  'reservation.auto_status': 'updated reservation status automatically',
  'payment.recorded': 'recorded a payment',
  'payment.deleted': 'deleted a payment',
  'staff.created': 'added a team member',
  'settings.updated': 'updated company settings',
};

export default function OverviewPage() {
  const { role } = useAuth();
  const { data, loading, error, reload } = useFetch<OverviewData>('/overview');

  if (loading) return <Spinner label="Loading your overview…" />;
  if (error || !data) return <ErrorState message={error || 'Could not load the overview.'} onRetry={reload} />;

  const { kpis, today, alerts, data_gaps, overdue, income, agents, activity } = data;
  const months: { label: string; value: number }[] = [];
  const monthMap: Record<string, number> = {};
  for (const row of income) monthMap[row.month] = (monthMap[row.month] || 0) + row.total;
  const sorted = Object.keys(monthMap).sort();
  for (const m of sorted.slice(-6)) {
    const [y, mo] = m.split('-');
    months.push({ label: new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-KE', { month: 'short' }), value: monthMap[m] });
  }

  const isCaretaker = role === 'caretaker';
  const showFinancials = !isCaretaker;
  const showEnquiries = can(role, 'viewEnquiries');
  const showAlerts = can(role, 'viewAlerts');
  const showReports = can(role, 'viewReports');

  const roleDescription =
    role === 'agent'
      ? 'Your listings, clients, bookings and payments — scoped strictly to your accounts.'
      : role === 'accountant'
        ? 'Financial overview, collected payments, balances owed and revenue reconciliation.'
        : role === 'caretaker'
          ? 'Property readiness, fleet service & compliance alerts, today’s check-ins/pickups and viewing schedules.'
          : role === 'viewer'
            ? 'Read-only company overview across listings, sales, collections and performance.'
            : 'Live operations across land, houses, short stays and car hire.';

  return (
    <>
      <PageHeader
        title="Overview"
        description={roleDescription}
        actions={
          <>
            {role === 'dev' && (
              <Link to="/portal/system" className="inline-flex h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-navy hover:bg-mist">
                System health
              </Link>
            )}
            {can(role, 'publish') && kpis.pending_approvals > 0 && (
              <Link to="/portal/approvals" className="inline-flex h-11 items-center rounded-lg border border-brand-amber/40 bg-brand-amber/10 px-4 text-sm font-semibold text-amber-800 hover:bg-brand-amber/20">
                Review {kpis.pending_approvals} approval{kpis.pending_approvals > 1 ? 's' : ''}
              </Link>
            )}
            {can(role, 'confirmPayments') && (kpis.pending_payments ?? 0) > 0 && (
              <Link to="/portal/payments?status=pending" className="inline-flex h-11 items-center rounded-lg border border-brand-amber/40 bg-brand-amber/10 px-4 text-sm font-semibold text-amber-800 hover:bg-brand-amber/20">
                Confirm {kpis.pending_payments} payment{(kpis.pending_payments ?? 0) > 1 ? 's' : ''} ({fmtKES(kpis.pending_payments_value ?? 0)})
              </Link>
            )}
            {can(role, 'recordPayments') && (
              <Link to="/portal/reservations" className="inline-flex h-11 items-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-accent">
                Sales & Reservations
              </Link>
            )}
            {isCaretaker && (
              <Link to="/portal/alerts" className="inline-flex h-11 items-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-accent">
                Fleet & site alerts
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {can(role, 'viewListings') && (
          <Stat label="Active listings" value={kpis.active_listings} icon={<ListChecks className="h-5 w-5" />} tone="navy" />
        )}
        {['dev', 'admin', 'manager', 'agent'].includes(role || '') && (
          <Stat label={can(role, 'publish') ? 'Pending approvals' : 'Awaiting approval'} value={kpis.pending_approvals} icon={<ClipboardList className="h-5 w-5" />} tone="amber" hint={can(role, 'publish') ? 'Ready to publish' : 'Submitted drafts'} />
        )}
        {showEnquiries && <Stat label="New enquiries" value={kpis.new_enquiries} icon={<MessageSquare className="h-5 w-5" />} tone="green" />}
        {can(role, 'viewClients') && <Stat label="Clients" value={kpis.clients} icon={<Contact className="h-5 w-5" />} tone="slate" />}
        {showFinancials && (
          <>
            <Stat label="Reserved value" value={fmtKES(kpis.reserved_value)} icon={<TrendingUp className="h-5 w-5" />} tone="navy" hint={kpis.closed_sales ? `${kpis.closed_sales} completed sales` : undefined} />
            <Stat label="Collected" value={fmtKES(kpis.collected)} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" hint={kpis.collection_rate !== undefined ? `${kpis.collection_rate}% collected · Net ${fmtKES(kpis.net_revenue ?? kpis.collected)}` : undefined} />
            <Stat label="Outstanding" value={fmtKES(kpis.outstanding)} icon={<Wallet className="h-5 w-5" />} tone="red" hint={kpis.expected_monthly_instalments ? `Instalments: ${fmtKES(kpis.expected_monthly_instalments)}/mo` : 'Balances on open reservations'} />
            <Stat label="Commission earned" value={fmtKES(kpis.commission_earned ?? 0)} icon={<CalendarClock className="h-5 w-5" />} tone="slate" hint={can(role, 'viewViewings') ? `${kpis.upcoming_viewings} upcoming viewings` : undefined} />
          </>
        )}
        {isCaretaker && (
          <>
            <Stat label="Upcoming viewings" value={kpis.upcoming_viewings} icon={<CalendarClock className="h-5 w-5" />} tone="green" />
            <Stat label="Fleet alerts" value={alerts.length} icon={<AlertTriangle className="h-5 w-5" />} tone={alerts.some((a) => a.level === 'red') ? 'red' : 'amber'} hint="Insurance, service & licence" />
            <Stat label="Listings missing info" value={data_gaps.length} icon={<ImageIcon className="h-5 w-5" />} tone="slate" hint="Missing photos or map pins" />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {showFinancials && (
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-ink">Payments collected</h2>
                <p className="text-xs text-ink-muted">Last {months.length || 0} months with recorded payments</p>
              </div>
              {showReports && (
                <Link to="/portal/reports" className="text-xs font-semibold text-navy hover:underline">
                  Full reports →
                </Link>
              )}
            </div>
            <div className="mt-4">
              {months.length ? <BarChart data={months} height={170} /> : <p className="py-10 text-center text-sm text-ink-muted">No payments recorded yet.</p>}
            </div>
          </Card>
        )}

        <Card className={isCaretaker ? 'lg:col-span-3' : undefined}>
          <h2 className="text-base font-bold text-ink">Today’s check-ins & pickups</h2>
          <p className="text-xs text-ink-muted">{fmtDate(todayISO())}</p>
          <div className="mt-3 space-y-2">
            {today.length === 0 && <p className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No check-ins, pickups or returns scheduled today.</p>}
            {today.map((r) =>
              can(role, 'viewReservations') ? (
                <Link key={r.id} to="/portal/reservations" className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 transition hover:bg-mist">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{r.client_name}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {r.listing_type === 'car' ? (r.start_date === todayISO() ? 'Pickup' : 'Return') : 'Check-in/out'} · {r.listing_title}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-mono text-xs font-semibold text-navy">{r.start_date === todayISO() ? r.start_date : r.end_date}</span>
                </Link>
              ) : (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{r.listing_title}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {r.listing_type === 'car' ? (r.start_date === todayISO() ? 'Vehicle pickup' : 'Vehicle return') : 'Stay check-in/out'}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-mono text-xs font-semibold text-navy">{r.start_date === todayISO() ? r.start_date : r.end_date}</span>
                </div>
              ),
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {showAlerts && (
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-brand-amber" />
                <h2 className="text-base font-bold text-ink">Fleet alerts</h2>
              </div>
              <Link to="/portal/alerts" className="text-xs font-semibold text-navy hover:underline">
                View all →
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">Red: insurance · Amber: service or licence.</p>
            <ul className="mt-3 space-y-2">
              {alerts.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">All vehicles are compliant.</li>}
              {alerts.slice(0, 6).map((a) => (
                <li
                  key={`${a.listing_id}-${a.reason}`}
                  className={`rounded-lg border p-3 text-sm ${a.level === 'red' ? 'border-danger/25 bg-danger/5' : 'border-brand-amber/35 bg-brand-amber/10'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{a.reason}</span>
                    <span className={`text-[11px] font-semibold uppercase ${a.level === 'red' ? 'text-danger' : 'text-amber-800'}`}>
                      {a.level === 'red' ? 'Urgent' : 'Due soon'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">{a.title}{a.due ? ` · ${fmtDate(a.due)}` : ''}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {can(role, 'viewListings') && (
          <Card>
            <div className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-navy" />
              <h2 className="text-base font-bold text-ink">Needs attention</h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">Listings missing photos or a location pin.</p>
            <ul className="mt-3 space-y-2">
              {data_gaps.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">Every published listing has photos and a pin.</li>}
              {data_gaps.map((g) => (
                <li key={g.id}>
                  <Link to={can(role, 'write') || can(role, 'updateOperations') ? `/portal/listings/${g.id}/edit` : '/portal/listings'} className="flex items-start justify-between gap-2 rounded-lg border border-line p-3 text-sm transition hover:bg-mist">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{g.title}</span>
                      <span className="block text-xs text-ink-muted">Missing: {g.missing.join(', ')}</span>
                    </span>
                    <MapPin className="h-4 w-4 shrink-0 text-brand-amber" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {showFinancials && (
          <Card className={!showAlerts ? 'lg:col-span-3' : undefined}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-danger" />
                <h2 className="text-base font-bold text-ink">Overdue balances</h2>
              </div>
              {can(role, 'recordPayments') && overdue.length > 0 && (
                <Link to="/portal/payments" className="text-xs font-semibold text-brand-green hover:underline">
                  Record payment →
                </Link>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">Instalment plans in arrears, ended stays or hires with a balance, and unpaid sales older than 30 days.</p>
            <ul className="mt-3 space-y-2">
              {overdue.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No overdue balances.</li>}
              {overdue.map((r) => (
                <li key={r.id}>
                  <Link to="/portal/reservations" className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm transition hover:bg-mist">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{r.client_name}</span>
                      <span className="block truncate text-xs text-ink-muted">{r.ref} · {r.listing_title}{r.overdue && r.days_overdue ? ` · ${r.days_overdue} days overdue` : ''}</span>
                    </span>
                    <span className="tabular shrink-0 text-right font-mono text-xs font-semibold text-danger">{fmtKES(r.overdue ? r.arrears ?? r.balance : r.balance)}{r.overdue && <span className="block font-sans text-[10px] font-normal text-ink-muted">arrears of {fmtKES(r.balance)}</span>}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {agents.length > 0 && (
        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-navy" />
              <h2 className="text-base font-bold text-ink">{role === 'agent' ? 'Your performance' : 'Agent performance'}</h2>
            </div>
            <Link to="/portal/reports" className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
              Full report <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="table-scroll mt-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="px-3 py-2 font-semibold">Agent</th>
                  <th className="px-3 py-2 font-semibold">Listings</th>
                  <th className="px-3 py-2 font-semibold">Clients</th>
                  <th className="px-3 py-2 font-semibold">Reservations</th>
                  <th className="px-3 py-2 font-semibold">Collected</th>
                  <th className="px-3 py-2 font-semibold">Commission</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id} className="border-t border-line">
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-2 font-semibold text-ink"><Avatar name={a.name} size={28} /> {a.name}</span>
                    </td>
                    <td className="tabular px-3 py-2.5">{a.listings}</td>
                    <td className="tabular px-3 py-2.5">{a.clients}</td>
                    <td className="tabular px-3 py-2.5">{a.reservations}</td>
                    <td className="tabular px-3 py-2.5 font-semibold text-brand-green">{fmtKES(a.collected)}{a.collection_rate !== undefined ? <span className="ml-1 text-xs font-normal text-ink-muted">({a.collection_rate}%)</span> : null}</td>
                    <td className="tabular px-3 py-2.5 font-semibold text-ink">{fmtKES(a.commission_earned ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-navy" />
          <h2 className="text-base font-bold text-ink">Recent activity</h2>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {activity.length === 0 && <li className="py-4 text-sm text-ink-muted">No activity yet.</li>}
          {activity.map((a) => {
            const d = (a.details || {}) as Record<string, unknown>;
            let detail = '';
            if (typeof d.title === 'string') detail = d.title;
            else if (typeof d.name === 'string') detail = d.name;
            else if (typeof d.ref === 'string') detail = d.ref;
            const changes = d.changes as Record<string, { from: number | null; to: number | null }> | undefined;
            return (
              <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold text-ink">{a.actor_name}</span>{' '}
                  <span className="text-ink-muted">{ACTION_LABEL[a.action] ?? a.action.replace(/_/g, ' ')}</span>
                  {detail && <span className="text-ink"> “{detail}”</span>}
                  {changes?.price && <span className="ml-1 rounded bg-brand-amber/15 px-1.5 py-0.5 text-xs font-semibold text-amber-800 tabular">{fmtShort(changes.price.from)} → {fmtShort(changes.price.to)}</span>}
                </span>
                <span className="shrink-0 text-xs text-ink-muted">{fmtDateTime(a.created_at)}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
