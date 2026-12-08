import { Download, CircleDollarSign, TrendingUp, Wallet, ListChecks, Tag, MessageSquare } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import { fmtKES, fmtShort } from '../../lib/format';
import { can } from '../../lib/permissions';
import { useAuth } from '../../contexts/AuthContext';
import { downloadCsv } from '../../lib/ics';
import { BarChart } from '../../components/portal/shared';
import { Avatar, Button, Card, ErrorState, PageHeader, Spinner, Stat, StatusPill, Th, Td } from '../../components/ui';
import { DataTable } from '../../components/portal/shared';
import { typeLabel } from '../../lib/constants';

interface ReportData {
  totals: Record<string, number>;
  listings_by_type: Record<string, { total: number; published: number; pending: number; sold: number; reserved_value: number; collected: number }>;
  listings_by_status: Record<string, number>;
  enquiries_by_status: Record<string, number>;
  viewings_by_status: Record<string, number>;
  reservations_by_status: Record<string, number>;
  payments_by_method: Record<string, { count: number; total: number }>;
  revenue_by_month: { month: string; total: number }[];
  revenue_by_type: Record<string, number>;
  enquiry_conversion: { total: number; won: number; lost: number; open: number; rate: number };
  agents: { id: number; name: string; listings: number; published: number; clients: number; enquiries: number; won: number; reservations: number; reservation_value: number; collected: number; commission_earned?: number; collection_rate?: number }[];
  fleet: { id: number; title: string; reg_no: string; status: string; insurance_expiry: string; next_service_date: string; current_mileage: number; next_service_mileage: number; driver_licence_expiry: string; compliance: string; alerts: { reason: string }[]; hires: number }[];
  outstanding_balances: { id: number; ref: string; client_name: string; listing_title: string; balance: number; status: string }[];
}

const monthLabel = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString('en-KE', { month: 'short' });

function Breakdown({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data || {});
  const max = Math.max(1, ...entries.map(([, v]) => Number(v)));
  if (!entries.length) return <Card><h3 className="text-sm font-bold text-ink">{title}</h3><p className="mt-2 text-sm text-ink-muted">No data yet.</p></Card>;
  return (
    <Card>
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <ul className="mt-3 space-y-2">
        {entries.map(([key, value]) => (
          <li key={key}>
            <div className="flex items-center justify-between text-xs"><span className="capitalize text-ink">{key}</span><span className="tabular font-semibold text-ink">{Number(value).toLocaleString('en-KE')}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-mist"><div className="h-1.5 rounded-full bg-navy" style={{ width: `${Math.max(4, (Number(value) / max) * 100)}%` }} /></div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function ReportsPage() {
  const { role } = useAuth();
  const { data, loading, error, reload } = useFetch<ReportData>('/reports');
  const { data: payments } = useFetch<{ paid_date: string; client_name: string; reservation_ref: string; method: string; reference: string; amount: number }>('/payments');
  const { data: reservations } = useFetch<{ ref: string; client_name: string; listing_title: string; start_date: string; end_date: string; total: number; paid: number; balance: number; status: string }>('/reservations');

  if (loading) return <Spinner label="Building reports…" />;
  if (error || !data) return <ErrorState message={error || 'Could not build the report.'} onRetry={reload} />;
  const t = data.totals;

  const exportPayments = () => {
    downloadCsv(`rence-payments-${new Date().toISOString().slice(0, 10)}.csv`, [['Date', 'Client', 'Reservation', 'Method', 'Reference', 'Amount (KES)'], ...((payments || []) as Array<{ paid_date: string; client_name: string; reservation_ref: string; method: string; reference: string; amount: number }>).map((p) => [p.paid_date, p.client_name, p.reservation_ref, p.method, p.reference, p.amount])]);
  };
  const exportReservations = () => {
    downloadCsv(`rence-reservations-${new Date().toISOString().slice(0, 10)}.csv`, [['Ref', 'Client', 'Listing', 'Start', 'End', 'Total (KES)', 'Paid (KES)', 'Balance (KES)', 'Status'], ...((reservations || []) as Array<{ ref: string; client_name: string; listing_title: string; start_date: string; end_date: string; total: number; paid: number; balance: number; status: string }>).map((r) => [r.ref, r.client_name, r.listing_title, r.start_date, r.end_date, r.total, r.paid, r.balance, r.status])]);
  };

  return (
    <>
      <PageHeader title="Reports" description={role === 'agent' ? 'Your own listings, clients, reservations and payments.' : 'Income by business line, outstanding balances, agent performance and fleet compliance — all live from the database.'} actions={<><Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportPayments}>Payments CSV</Button><Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportReservations}>Reservations CSV</Button></>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Collected" value={fmtKES(t.collected)} hint={t.collection_rate !== undefined ? `${t.collection_rate}% collected · Net ${fmtKES(t.net_revenue ?? t.collected)}` : undefined} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" />
        <Stat label="Outstanding" value={fmtKES(t.outstanding)} hint={t.expected_monthly_instalments ? `Monthly plans: ${fmtKES(t.expected_monthly_instalments)}/mo` : undefined} icon={<Wallet className="h-5 w-5" />} tone="red" />
        <Stat label="Sales & Reservation value" value={fmtKES(t.reservation_value)} hint={t.avg_deal_value ? `Avg deal ${fmtKES(t.avg_deal_value)} · ${t.closed_sales ?? 0} completed` : undefined} icon={<TrendingUp className="h-5 w-5" />} tone="navy" />
        <Stat label="Commission & Conversion" value={fmtKES(t.commission_earned ?? 0)} hint={`${data.enquiry_conversion.rate}% enquiry win rate (${data.enquiry_conversion.won}/${data.enquiry_conversion.total})`} icon={<MessageSquare className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-base font-bold text-ink">Revenue by month</h2>
          <p className="text-xs text-ink-muted">Received payments, last 12 months</p>
          <div className="mt-4">{data.revenue_by_month.length ? <BarChart data={data.revenue_by_month.map((r) => ({ label: monthLabel(r.month), value: r.total }))} height={190} /> : <p className="py-10 text-center text-sm text-ink-muted">No payments recorded yet.</p>}</div>
          <h3 className="mt-6 text-sm font-bold text-ink">Revenue by business line</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {Object.entries(data.revenue_by_type).map(([type, total]) => (
              <li key={type} className="flex items-center justify-between rounded-lg bg-mist px-3 py-2 text-sm"><span className="font-semibold text-ink">{typeLabel(type)}</span><span className="tabular font-bold text-brand-green">{fmtKES(total)}</span></li>
            ))}
            {!Object.keys(data.revenue_by_type).length && <li className="text-sm text-ink-muted">No revenue yet.</li>}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-bold text-ink">Listings by type</h2>
            <ul className="mt-3 space-y-3">
              {Object.entries(data.listings_by_type).map(([type, s]) => (
                <li key={type}>
                  <div className="flex items-center justify-between text-xs"><span className="font-semibold text-ink">{typeLabel(type)}</span><span className="tabular text-ink-muted">{s.published} live · {s.sold} sold</span></div>
                  <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-mist">
                    <div className="bg-brand-green" style={{ width: `${(s.published / Math.max(1, s.total)) * 100}%` }} title="Published" />
                    <div className="bg-brand-amber" style={{ width: `${(s.pending / Math.max(1, s.total)) * 100}%` }} title="Pending" />
                    <div className="bg-slate-muted" style={{ width: `${(s.sold / Math.max(1, s.total)) * 100}%` }} title="Sold" />
                  </div>
                  <p className="tabular mt-1 text-[11px] text-ink-muted">{s.total} total · reserved {fmtShort(s.reserved_value)} · collected {fmtShort(s.collected)}</p>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ListChecks className="h-4 w-4" /> List status</h2>
            <ul className="mt-3 flex flex-wrap gap-1.5">{Object.entries(data.listings_by_status).map(([s, n]) => <li key={s}><StatusPill status={s} /> <span className="tabular text-xs text-ink-muted">{n}</span></li>)}</ul>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><Tag className="h-4 w-4" /> Payments by method</h2>
            <ul className="mt-3 space-y-2">{Object.entries(data.payments_by_method).map(([m, s]) => <li key={m} className="flex items-center justify-between text-sm"><span className="text-ink">{m}</span><span className="tabular font-semibold text-ink">{fmtKES(s.total)} <span className="text-xs font-normal text-ink-muted">({s.count})</span></span></li>)}{!Object.keys(data.payments_by_method).length && <li className="text-sm text-ink-muted">No payments yet.</li>}</ul>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Breakdown title="Enquiries by status" data={data.enquiries_by_status} />
        <Breakdown title="Viewings by status" data={data.viewings_by_status} />
        <Breakdown title="Reservations by status" data={data.reservations_by_status} />
      </div>

      {data.agents.length > 0 && (
        <Card className="mt-6" padded={false}>
          <div className="px-5 py-4"><h2 className="text-base font-bold text-ink">{role === 'agent' ? 'Your performance' : 'Agent performance'}</h2></div>
          <div className="table-scroll border-t border-line"><table className="w-full"><thead><tr><Th>Agent</Th><Th>Listings</Th><Th>Live</Th><Th>Clients</Th><Th>Enquiries</Th><Th>Won</Th><Th>Reservations</Th><Th>Agreed value</Th><Th>Collected (%)</Th><Th>Commission</Th></tr></thead><tbody>
            {data.agents.map((a) => <tr key={a.id} className="border-t border-line"><Td><span className="flex items-center gap-2 font-semibold text-ink"><Avatar name={a.name} size={26} /> {a.name}</span></Td><Td className="tabular">{a.listings}</Td><Td className="tabular">{a.published}</Td><Td className="tabular">{a.clients}</Td><Td className="tabular">{a.enquiries}</Td><Td className="tabular">{a.won}</Td><Td className="tabular">{a.reservations}</Td><Td className="tabular">{fmtKES(a.reservation_value)}</Td><Td className="tabular font-semibold text-brand-green">{fmtKES(a.collected)}{a.collection_rate !== undefined ? <span className="ml-1 text-xs font-normal text-ink-muted">({a.collection_rate}%)</span> : null}</Td><Td className="tabular font-semibold text-ink">{fmtKES(a.commission_earned ?? 0)}</Td></tr>)}
          </tbody></table></div>
        </Card>
      )}

      {data.fleet.length > 0 && (
        <Card className="mt-6" padded={false}>
          <div className="px-5 py-4"><h2 className="text-base font-bold text-ink">Fleet compliance</h2><p className="text-xs text-ink-muted">Insurance and driver details stay in the portal.</p></div>
          <DataTable className="rounded-none shadow-none ring-0">
            <thead><tr><Th>Vehicle</Th><Th>Registration</Th><Th>Insurance expiry</Th><Th>Next service</Th><Th>Mileage</Th><Th>Licence expiry</Th><Th>Hires</Th><Th>Compliance</Th></tr></thead>
            <tbody>{data.fleet.map((c) => <tr key={c.id} className="border-t border-line"><Td className="font-semibold text-ink">{c.title}</Td><Td className="tabular">{c.reg_no}</Td><Td className="text-xs">{c.insurance_expiry}</Td><Td className="text-xs">{c.next_service_date ?? '—'}</Td><Td className="tabular text-xs">{c.current_mileage ?? '—'} / {c.next_service_mileage ?? '—'}</Td><Td className="text-xs">{c.driver_licence_expiry ?? '—'}</Td><Td className="tabular">{c.hires}</Td><Td><StatusPill status={c.compliance === 'compliant' ? 'published' : 'maintenance'} /> <span className="text-xs text-ink-muted">{c.compliance}</span></Td></tr>)}</tbody>
          </DataTable>
        </Card>
      )}

      <Card className="mt-6" padded={false}>
        <div className="px-5 py-4"><h2 className="text-base font-bold text-ink">Outstanding balances</h2></div>
        {data.outstanding_balances.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-muted">Everything is paid up.</p> : (
          <DataTable className="rounded-none shadow-none ring-0"><thead><tr><Th>Ref</Th><Th>Client</Th><Th>Listing</Th><Th>Status</Th><Th className="text-right">Balance</Th></tr></thead><tbody>{data.outstanding_balances.map((r) => <tr key={r.id} className="border-t border-line"><Td className="tabular font-semibold text-ink">{r.ref}</Td><Td>{r.client_name}</Td><Td className="max-w-[220px] truncate">{r.listing_title}</Td><Td><StatusPill status={r.status} /></Td><Td className="tabular text-right font-bold text-danger">{fmtKES(r.balance)}</Td></tr>)}</tbody></DataTable>
        )}
      </Card>
      {can(role, 'seeAll') && <p className="mt-4 text-xs text-ink-muted">Reports refresh every time you open this page. CSV exports contain only the records your role can see.</p>}
    </>
  );
}
