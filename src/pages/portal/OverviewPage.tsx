import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarClock, CircleDollarSign, ClipboardList, Contact, ListChecks, MapPin, MessageSquare, TrendingUp, Wallet, Image as ImageIcon, ArrowRight, UserCheck, Sparkles } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Overview as OverviewData } from '../../lib/types';
import { fmtKES, fmtShort, fmtDate, fmtDateTime, todayISO } from '../../lib/format';
import { Stat, Card, Spinner, ErrorState, StatusPill, Avatar } from '../../components/ui';
import { BarChart, DataTable } from '../../components/portal/shared';
import { PageHeader } from '../../components/ui';
import { can } from '../../lib/permissions';
import { useAuth } from '../../contexts/AuthContext';
import { typeLabel } from '../../lib/constants';

const ACTION_LABEL: Record<string, string> = {
  'listing.created': 'added a listing',
  'listing.submitted': 'submitted a listing for approval',
  'listing.updated': 'updated a listing',
  'listing.published': 'published a listing',
  'listing.returned': 'returned a listing to draft',
  'listing.price_changed': 'changed a price',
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

  return (
    <>
      <PageHeader
        title="Overview"
        description={role === 'agent' ? 'Your listings, clients, bookings and payments — nothing from other agents.' : 'Everything happening across land, houses, short stays and car hire.'}
        actions={
          <>
            {can(role, 'write') && (
              <Link to="/portal/listings/new" className="inline-flex h-11 items-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-accent">
                Add listing
              </Link>
            )}
            <Link to="/portal/enquiries" className="inline-flex h-11 items-center rounded-lg bg-white px-4 text-sm font-semibold text-ink ring-1 ring-line hover:bg-mist">
              Enquiries
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active listings" value={kpis.active_listings} icon={<ListChecks className="h-5 w-5" />} tone="navy" />
        <Stat label={can(role, 'publish') ? 'Pending approvals' : 'Awaiting approval'} value={kpis.pending_approvals} icon={<ClipboardList className="h-5 w-5" />} tone="amber" hint={can(role, 'publish') ? 'Listings waiting for you' : 'Your drafts sent to Admin'} />
        <Stat label="New enquiries" value={kpis.new_enquiries} icon={<MessageSquare className="h-5 w-5" />} tone="green" />
        <Stat label="Clients" value={kpis.clients} icon={<Contact className="h-5 w-5" />} tone="slate" />
        <Stat label="Reserved value" value={fmtKES(kpis.reserved_value)} icon={<TrendingUp className="h-5 w-5" />} tone="navy" />
        <Stat label="Collected" value={fmtKES(kpis.collected)} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" />
        <Stat label="Outstanding" value={fmtKES(kpis.outstanding)} icon={<Wallet className="h-5 w-5" />} tone="red" hint="Balances on open reservations" />
        <Stat label="Upcoming viewings" value={kpis.upcoming_viewings} icon={<CalendarClock className="h-5 w-5" />} tone="slate" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">Payments collected</h2>
              <p className="text-xs text-ink-muted">Last {months.length || 0} months with recorded payments</p>
            </div>
            <Link to="/portal/reports" className="text-xs font-semibold text-navy hover:underline">
              Reports →
            </Link>
          </div>
          <div className="mt-4">
            {months.length ? <BarChart data={months} height={170} /> : <p className="py-10 text-center text-sm text-ink-muted">No payments recorded yet.</p>}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">Today's check-ins & pickups</h2>
          <p className="text-xs text-ink-muted">{fmtDate(todayISO())}</p>
          <div className="mt-3 space-y-2">
            {today.length === 0 && <p className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No check-ins, pickups or returns today.</p>}
            {today.map((r) => (
              <Link key={r.id} to="/portal/reservations" className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 hover:bg-mist">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{r.client_name}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {r.listing_type === 'car' ? (r.start_date === todayISO() ? 'Pickup' : 'Return') : 'Check-in/out'} · {r.listing_title}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-navy">{r.start_date === todayISO() ? r.start_date : r.end_date}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-brand-amber" />
            <h2 className="text-base font-bold text-ink">Fleet alerts</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">Red: insurance. Amber: service or driver licence.</p>
          <ul className="mt-3 space-y-2">
            {alerts.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No fleet alerts. {role === 'agent' ? 'Your vehicles are compliant.' : 'All vehicles are compliant.'}</li>}
            {alerts.slice(0, 6).map((a) => (
              <li key={`${a.listing_id}-${a.reason}`} className="flex items-start gap-2 rounded-lg p-3 text-sm ring-1 ring-inset" style={{ background: a.level === 'red' ? 'rgba(179,38,30,0.06)' : 'rgba(224,165,38,0.12)', borderColor: a.level === 'red' ? 'rgba(179,38,30,0.25)' : 'rgba(224,165,38,0.4)' }}>
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${a.level === 'red' ? 'bg-danger' : 'bg-brand-amber'}`} />
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{a.reason}</span>
                  <span className="block truncate text-xs text-ink-muted">{a.title}{a.due ? ` · ${fmtDate(a.due)}` : ''}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link to="/portal/alerts" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
            All alerts <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-navy" />
            <h2 className="text-base font-bold text-ink">Needs attention</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">Listings missing photos or a location pin.</p>
          <ul className="mt-3 space-y-2">
            {data_gaps.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">Every published or pending listing has photos and a pin.</li>}
            {data_gaps.map((g) => (
              <li key={g.id}>
                <Link to={`/portal/listings/${g.id}/edit`} className="flex items-start justify-between gap-2 rounded-lg border border-line p-3 text-sm hover:bg-mist">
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

        <Card>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-danger" />
            <h2 className="text-base font-bold text-ink">Overdue balances</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">Open reservations with money still owed.</p>
          <ul className="mt-3 space-y-2">
            {overdue.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No overdue balances.</li>}
            {overdue.map((r) => (
              <li key={r.id}>
                <Link to="/portal/reservations" className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm hover:bg-mist">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{r.client_name}</span>
                    <span className="block truncate text-xs text-ink-muted">{r.ref} · {r.listing_title}</span>
                  </span>
                  <span className="tabular shrink-0 font-semibold text-danger">{fmtKES(r.balance)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {agents.length > 0 && (
        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-navy" />
              <h2 className="text-base font-bold text-ink">{role === 'agent' ? 'Your performance' : 'Agent performance'}</h2>
            </div>
            <Link to="/portal/reports" className="text-xs font-semibold text-navy hover:underline">Full report →</Link>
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
                    <td className="tabular px-3 py-2.5 font-semibold text-brand-green">{fmtKES(a.collected)}</td>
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
                  {changes?.price && <span className="ml-1 rounded bg-brand-amber/15 px-1.5 py-0.5 text-xs font-semibold text-amber-700 tabular">{fmtShort(changes.price.from)} → {fmtShort(changes.price.to)}</span>}
                </span>
                <span className="shrink-0 text-xs text-ink-muted">{fmtDateTime(a.created_at)}</span>
              </li>
            );
          })}
        </ul>
      </Card>
      <div className="mt-6 flex items-center gap-2 rounded-xl bg-navy/5 p-4 text-sm text-ink-muted">
        <Sparkles className="h-4 w-4 text-navy" />
        <span>
          Quick links: <Link to="/portal/listings" className="font-semibold text-navy hover:underline">add a listing</Link>,{' '}
          <Link to="/portal/clients" className="font-semibold text-navy hover:underline">register a client</Link>,{' '}
          <Link to="/portal/reservations" className="font-semibold text-navy hover:underline">create a reservation</Link> or{' '}
          <Link to="/portal/payments" className="font-semibold text-navy hover:underline">record a payment</Link>.
        </span>
      </div>
    </>
  );
}
