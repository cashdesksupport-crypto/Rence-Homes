import { useMemo, useState } from 'react';
import { CreditCard, Trash2, CircleDollarSign, Wallet, Receipt } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Payment, Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, todayISO } from '../../lib/format';
import { del } from '../../lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Spinner, Select, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable, PaymentForm } from '../../components/portal/shared';

export default function PaymentsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<Payment[]>('/payments');
  const { data: reservations } = useFetch<Reservation[]>('/reservations');
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Payment | null>(null);
  const [method, setMethod] = useState('all');
  const [month, setMonth] = useState('all');

  const rows = useMemo(() => (data || []).filter((p) => (method === 'all' || p.method === method) && (month === 'all' || p.paid_date.startsWith(month))), [data, method, month]);
  const received = rows.filter((p) => p.status === 'received').reduce((s, p) => s + Number(p.amount || 0), 0);
  const monthReceived = (data || []).filter((p) => p.status === 'received' && p.paid_date.startsWith(todayISO().slice(0, 7))).reduce((s, p) => s + Number(p.amount || 0), 0);
  const methods = [...new Set((data || []).map((p) => p.method))];
  const months = [...new Set((data || []).map((p) => p.paid_date.slice(0, 7)))].sort().reverse();

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/payments', { id: toDelete.id });
      toast('Payment deleted. The reservation balance has been updated.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the payment.', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Payments" description="Payments recorded manually against reservations — M-Pesa, bank transfer, cash, cheque or card. A payment can never exceed the agreed total." actions={can(role, 'write') ? <Button icon={<CreditCard className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Record payment</Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><span className="rounded-xl bg-brand-green/10 p-2.5 text-brand-green"><CircleDollarSign className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Received (filtered)</p><p className="tabular text-xl font-bold text-ink">{fmtKES(received)}</p></div></div>
        <div className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><span className="rounded-xl bg-navy/10 p-2.5 text-navy"><Receipt className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">This month</p><p className="tabular text-xl font-bold text-ink">{fmtKES(monthReceived)}</p></div></div>
        <div className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><span className="rounded-xl bg-brand-amber/15 p-2.5 text-amber-700"><Wallet className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Outstanding (open)</p><p className="tabular text-xl font-bold text-ink">{fmtKES((reservations || []).filter((r) => r.status !== 'cancelled').reduce((s, r) => s + Number(r.balance || 0), 0))}</p></div></div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-44" aria-label="Filter by method"><option value="all">All methods</option>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" aria-label="Filter by month"><option value="all">All months</option>{months.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
      </div>
      {loading && <Spinner label="Loading payments…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No payments" message="Record a deposit or balance against a reservation." />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Date</Th><Th>Client</Th><Th>Reservation</Th><Th>Method</Th><Th>Reference</Th><Th>Status</Th><Th>Recorded by</Th><Th className="text-right">Amount</Th><Th></Th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-line hover:bg-mist/40">
                <Td className="text-xs">{fmtDate(p.paid_date)}</Td>
                <Td>{p.client_name ?? '—'}</Td>
                <Td><span className="tabular block font-semibold text-ink">{p.reservation_ref}</span><span className="block max-w-[180px] truncate text-xs text-ink-muted">{p.listing_title}</span></Td>
                <Td>{p.method}</Td>
                <Td className="text-xs">{p.reference ?? '—'}</Td>
                <Td>{p.status === 'received' ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">Received</span> : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">Pending</span>}</Td>
                <Td className="text-xs">{p.recorded_by_name ?? '—'}</Td>
                <Td className="tabular text-right font-bold text-brand-green">{fmtKES(p.amount)}</Td>
                <Td>{can(role, 'deletePayments') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(p)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label="Delete payment" />}</Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <PaymentForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => reload()} reservations={reservations || []} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this payment?" message={<>The {toDelete?.method} payment of <strong className="tabular text-ink">{fmtKES(toDelete?.amount ?? 0)}</strong> on {toDelete?.reservation_ref} will be removed and the balance restored.</>} confirmLabel="Delete payment" />
      {role === 'agent' && <p className="mt-4 text-xs text-ink-muted">Agents can record payments on their own reservations. Deleting a payment needs a Manager or Administrator.</p>}
    </>
  );
}
