import { Link } from 'react-router-dom';
import { AlertTriangle, ShieldAlert, Wrench, CalendarClock, ImageOff, MapPinOff, Wallet, CheckCircle2 } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Overview } from '../../lib/types';
import { fmtKES, fmtDate, daysUntil } from '../../lib/format';
import { useAuth } from '../../contexts/AuthContext';
import { can } from '../../lib/permissions';
import { ErrorState, Spinner, StatusPill, Card, Button } from '../../components/ui';
import { PageHeader } from '../../components/ui';

export default function AlertsPage() {
  const { role } = useAuth();
  const { data, loading, error, reload } = useFetch<Overview>('/overview');
  if (loading) return <Spinner label="Checking alerts…" />;
  if (error || !data) return <ErrorState message={error || 'Could not load alerts.'} onRetry={reload} />;
  const { alerts, data_gaps, overdue } = data;
  const red = alerts.filter((a) => a.level === 'red');
  const amber = alerts.filter((a) => a.level === 'amber');
  const showOverdue = can(role, 'viewReservations');

  return (
    <>
      <PageHeader
        title="Alerts"
        description={
          role === 'caretaker'
            ? 'Fleet compliance, listings missing photos or pins, and today’s check-in/pickup schedule.'
            : 'Fleet compliance, listings missing photos or pins, and overdue balances — everything that needs a decision.'
        }
      />
      <Card className="mb-6">
        <div className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-navy" /><h2 className="text-base font-bold text-ink">Fleet compliance</h2></div>
        <p className="mt-0.5 text-xs text-ink-muted">Red: insurance expired or expiring within 14 days. Amber: service overdue or due within 14 days, service due by mileage, driver licence expired or expiring within 30 days.</p>
        {alerts.length === 0 && <p className="mt-4 flex items-center gap-2 rounded-lg bg-brand-green/5 p-3 text-sm font-semibold text-brand-green"><CheckCircle2 className="h-4 w-4" /> All vehicles are compliant.</p>}
        <ul className="mt-4 space-y-2">
          {red.map((a) => (
            <li key={`r-${a.listing_id}-${a.reason}`} className="flex flex-col gap-2 rounded-lg bg-danger/5 p-3 ring-1 ring-danger/20 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" /><span><span className="block font-semibold text-ink">{a.reason}</span><span className="text-xs text-ink-muted">{a.title}{a.due ? ` · ${fmtDate(a.due)}` : ''}</span></span></span>
              <Link to={`/portal/listings/${a.listing_id}/edit`} className="shrink-0 text-xs font-semibold text-navy hover:underline">Update vehicle →</Link>
            </li>
          ))}
          {amber.map((a) => (
            <li key={`a-${a.listing_id}-${a.reason}`} className="flex flex-col gap-2 rounded-lg bg-brand-amber/10 p-3 ring-1 ring-brand-amber/30 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-start gap-2 text-sm"><Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" /><span><span className="block font-semibold text-ink">{a.reason}</span><span className="text-xs text-ink-muted">{a.title}{a.due ? ` · ${fmtDate(a.due)}` : ''}</span></span></span>
              <Link to={`/portal/listings/${a.listing_id}/edit`} className="shrink-0 text-xs font-semibold text-navy hover:underline">Update vehicle →</Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className={`grid gap-6 ${showOverdue ? 'lg:grid-cols-2' : ''}`}>
        <Card>
          <div className="flex items-center gap-2"><ImageOff className="h-5 w-5 text-navy" /><h2 className="text-base font-bold text-ink">Listings missing photos or pins</h2></div>
          <ul className="mt-3 space-y-2">
            {data_gaps.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">Nothing missing.</li>}
            {data_gaps.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
                <span className="flex min-w-0 items-center gap-2"><span className="flex text-brand-amber">{g.missing.includes('photo') && <ImageOff className="h-4 w-4" />}{g.missing.includes('location pin') && <MapPinOff className="h-4 w-4" />}</span><span className="truncate font-semibold text-ink">{g.title}</span></span>
                <Link to={`/portal/listings/${g.id}/edit`} className="shrink-0 text-xs font-semibold text-navy hover:underline">Fix →</Link>
              </li>
            ))}
          </ul>
        </Card>
        {showOverdue && (
          <Card>
            <div className="flex items-center gap-2"><Wallet className="h-5 w-5 text-navy" /><h2 className="text-base font-bold text-ink">Overdue balances</h2></div>
            <p className="mt-0.5 text-xs text-ink-muted">Stays and hires that ended with a balance, or reservations older than 30 days still owed.</p>
            <ul className="mt-3 space-y-2">
              {overdue.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">No overdue balances.</li>}
              {overdue.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
                  <span className="min-w-0"><span className="block truncate font-semibold text-ink">{r.client_name}</span><span className="block truncate text-xs text-ink-muted">{r.ref} · {r.listing_title}</span></span>
                  <span className="tabular shrink-0 font-bold text-danger">{fmtKES(r.balance)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3"><Button variant="secondary" size="sm" to="/portal/reservations">Open reservations</Button></div>
          </Card>
        )}
      </div>

      <Card className="mt-6">
        <div className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-navy" /><h2 className="text-base font-bold text-ink">Today's check-ins, pickups and returns</h2></div>
        <ul className="mt-3 space-y-2">
          {data.today.length === 0 && <li className="rounded-lg bg-mist p-3 text-sm text-ink-muted">Nothing scheduled today.</li>}
          {data.today.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
              <span className="min-w-0"><span className="block truncate font-semibold text-ink">{r.client_name}</span><span className="block truncate text-xs text-ink-muted">{r.listing_title}</span></span>
              <span className="flex items-center gap-2 text-xs text-ink-muted"><StatusPill status={r.status} />{daysUntil(r.start_date) === 0 ? 'Starts today' : 'Ends today'}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
