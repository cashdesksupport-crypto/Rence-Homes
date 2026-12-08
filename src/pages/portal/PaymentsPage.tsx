import { useMemo, useState } from 'react';
import { CreditCard, Trash2, CircleDollarSign, Wallet, Receipt, Percent } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Payment, Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, todayISO } from '../../lib/format';
import { del } from '../../lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Spinner, Stat, StatusPill, Select, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable, PaymentForm } from '../../components/portal/shared';

export default function PaymentsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<Payment[]>('/payments');
  const { data: reservations, reload: reloadReservations } = useFetch<Reservation[]>('/reservations');
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Payment | null>(null);
  const [method, setMethod] = useState('all');
  const [month, setMonth] = useState('all');

  const rows = useMemo(() => (data || []).filter((p) => (method === 'all' || p.method === method) && (month === 'all' || p.paid_date.startsWith(month))), [data, method, month]);
  const received = rows.filter((p) => p.status === 'received').reduce((s, p) => s + Number(p.amount || 0), 0);
  const monthReceived = (data || []).filter((p) => p.status === 'received' && p.paid_date.startsWith(todayISO().slice(0, 7))).reduce((s, p) => s + Number(p.amount || 0), 0);
  const nonCancelled = (reservations || []).filter((r) => r.status !== 'cancelled');
  const agreedTotal = nonCancelled.reduce((s, r) => s + Number(r.total || 0), 0);
  const outstanding = nonCancelled.reduce((s, r) => s + Number(r.balance || 0), 0);
  const totalCollected = nonCancelled.reduce((s, r) => s + Number(r.paid || 0), 0);
  const collectionRate = agreedTotal > 0 ? Math.min(100, Math.round((totalCollected / agreedTotal) * 100)) : 0;
  const methods = [...new Set((data || []).map((p) => p.method))];
  const months = [...new Set((data || []).map((p) => p.paid_date.slice(0, 7)))].sort().reverse();

  const refreshAll = () => {
    reload();
    reloadReservations();
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/payments', { id: toDelete.id });
      toast('Payment deleted. Reservation balance and listing status have been updated.');
      refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the payment.', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Payments" description="Payments logged against sales and reservations — balances, collection %, commissions and property Sold status update automatically." actions={can(role, 'recordPayments') ? <Button icon={<CreditCard className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Record payment</Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Received (filtered)" value={fmtKES(received)} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" />
        <Stat label="This month" value={fmtKES(monthReceived)} icon={<Receipt className="h-5 w-5" />} tone="navy" />
        <Stat label="Outstanding (open)" value={fmtKES(outstanding)} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        <Stat label="Collection rate" value={`${collectionRate}%`} icon={<Percent className="h-5 w-5" />} tone="green" />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-44" aria-label="Filter by method"><option value="all">All methods</option>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" aria-label="Filter by month"><option value="all">All months</option>{months.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
      </div>
      {loading && <Spinner label="Loading payments…" />}
      {error && <ErrorState message={error} onRetry={refreshAll} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No payments" message="Record a deposit or balance against a reservation." />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Date</Th><Th>Client</Th><Th>Reservation</Th><Th>Method</Th><Th>Reference</Th><Th>Status</Th><Th>Recorded by</Th><Th className="text-right">Amount</Th><Th></Th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-line hover:bg-mist/40">
                <Td className="text-xs">{fmtDate(p.paid_date)}</Td>
                <Td>{p.client_name ?? '—'}</Td>
                <Td><span className="tabular block font-mono text-xs font-semibold text-ink">{p.reservation_ref}</span><span className="block max-w-[180px] truncate text-xs text-ink-muted">{p.listing_title}</span></Td>
                <Td>{p.method}</Td>
                <Td className="text-xs">{p.reference ?? '—'}</Td>
                <Td><StatusPill status={p.status} /></Td>
                <Td className="text-xs">{p.recorded_by_name ?? '—'}</Td>
                <Td className="tabular text-right font-bold text-brand-green">{fmtKES(p.amount)}</Td>
                <Td>{can(role, 'deletePayments') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(p)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label="Delete payment" />}</Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <PaymentForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={refreshAll} reservations={reservations || []} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this payment?" message={<>The {toDelete?.method} payment of <strong className="tabular text-ink">{fmtKES(toDelete?.amount ?? 0)}</strong> on {toDelete?.reservation_ref} will be removed and the balance restored.</>} confirmLabel="Delete payment" />
      {role === 'agent' && <p className="mt-4 text-xs text-ink-muted">Agents can record payments on their own reservations. Deleting a payment needs a Manager, Accountant or Administrator.</p>}
    </>
  );
}
