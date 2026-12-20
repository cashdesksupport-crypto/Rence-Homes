import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CreditCard, Ban, CircleDollarSign, Wallet, Receipt, Percent, CheckCircle2, Printer, Search, Hourglass } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Payment, Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, todayISO } from '../../lib/format';
import { put } from '../../lib/api';
import { Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Spinner, Stat, StatusPill, Select, Textarea, Th, Td } from '../../components/ui';
import { DataTable, PaymentForm, PaymentReceiptModal } from '../../components/portal/shared';

export default function PaymentsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch<Payment[]>('/payments');
  const { data: reservations, reload: reloadReservations } = useFetch<Reservation[]>('/reservations');
  const [formOpen, setFormOpen] = useState(false);
  const [receiptRow, setReceiptRow] = useState<Payment | null>(null);
  const [toVoid, setToVoid] = useState<Payment | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [method, setMethod] = useState('all');
  const statusParam = searchParams.get('status');
  const status = statusParam && ['pending', 'received', 'voided'].includes(statusParam) ? statusParam : 'all';
  const setStatus = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status');
    else next.set('status', value);
    setSearchParams(next, { replace: true });
  };
  const canConfirm = can(role, 'confirmPayments');
  const [month, setMonth] = useState('all');
  const [q, setQ] = useState('');

  const wantsNew = searchParams.get('new') === '1' && can(role, 'recordPayments');
  const modalOpen = formOpen || wantsNew;
  const closeModal = () => {
    setFormOpen(false);
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || []).filter((p) => {
      const stMatch = status === 'all' ? true : p.status === status;
      const mMatch = method === 'all' || p.method === method;
      const dMatch = month === 'all' || p.paid_date.startsWith(month);
      const sMatch = !term || `${p.client_name ?? ''} ${p.reservation_ref ?? ''} ${p.listing_title ?? ''} ${p.reference ?? ''}`.toLowerCase().includes(term);
      return stMatch && mMatch && dMatch && sMatch;
    });
  }, [data, status, method, month, q]);
  const pendingRows = (data || []).filter((p) => p.status === 'pending');
  const pendingValue = pendingRows.reduce((s, p) => s + Number(p.amount || 0), 0);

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

  const confirmPending = async (p: Payment) => {
    setConfirmingId(p.id);
    try {
      await put('/payments', { id: p.id, action: 'confirm' });
      toast(`Payment of ${fmtKES(p.amount)} confirmed. Reservation balance and status updated.`);
      refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not confirm this payment.', 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const voidPayment = async () => {
    if (!toVoid || voidReason.trim().length < 3) return;
    setVoiding(true);
    try {
      await put('/payments', { id: toVoid.id, action: 'void', reason: voidReason.trim() });
      toast('Payment voided. It stays on record but no longer counts toward the balance.');
      setToVoid(null);
      setVoidReason('');
      refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not void the payment.', 'error');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <>
      <PageHeader title="Payments" description="Payments logged against sales and reservations — balances, collection %, commissions and property Sold status update automatically." actions={can(role, 'recordPayments') ? <Button icon={<CreditCard className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Record payment</Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Received (filtered)" value={fmtKES(received)} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" />
        <Stat label="This month" value={fmtKES(monthReceived)} icon={<Receipt className="h-5 w-5" />} tone="navy" />
        <Stat label="Outstanding (open)" value={fmtKES(outstanding)} hint={pendingRows.length ? `${pendingRows.length} pending · ${fmtKES(pendingValue)} awaiting confirmation` : undefined} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        <Stat label="Collection rate" value={`${collectionRate}%`} icon={<Percent className="h-5 w-5" />} tone="green" />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search client, ref or M-Pesa code" className="pl-9" aria-label="Search payments" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44" aria-label="Filter by status"><option value="all">All statuses</option><option value="pending">Pending ({pendingRows.length})</option><option value="received">Received</option><option value="voided">Voided</option></Select>
        <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-44" aria-label="Filter by method"><option value="all">All methods</option>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" aria-label="Filter by month"><option value="all">All months</option>{months.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
      </div>
      {loading && <Spinner label="Loading payments…" />}
      {error && <ErrorState message={error} onRetry={refreshAll} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No payments" message={data?.length ? 'Nothing matches these filters.' : 'Record a deposit or balance against a reservation.'} />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Date</Th><Th>Client</Th><Th>Reservation</Th><Th>Method</Th><Th>Reference</Th><Th>Status</Th><Th>Recorded by</Th><Th className="text-right">Amount</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={`border-t border-line hover:bg-mist/40 ${p.status === 'voided' ? 'opacity-60' : ''}`}>
                <Td className="text-xs">{fmtDate(p.paid_date)}</Td>
                <Td>{p.client_name ?? '—'}</Td>
                <Td><span className="tabular block font-mono text-xs font-semibold text-ink">{p.reservation_ref}</span><span className="block max-w-[180px] truncate text-xs text-ink-muted">{p.listing_title}</span></Td>
                <Td>{p.method}</Td>
                <Td className="font-mono text-xs">{p.reference ?? '—'}</Td>
                <Td><StatusPill status={p.status} /></Td>
                <Td className="text-xs">{p.recorded_by_name ?? '—'}</Td>
                <Td className={`tabular text-right font-bold ${p.status === 'received' ? 'text-brand-green' : p.status === 'voided' ? 'text-ink-muted line-through' : 'text-amber-700'}`}>{fmtKES(p.amount)}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    {canConfirm && p.status === 'pending' && (
                      <Button size="sm" variant="whatsapp" loading={confirmingId === p.id} onClick={() => confirmPending(p)} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Confirm</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setReceiptRow(p)} icon={<Printer className="h-3.5 w-3.5" />} aria-label="View payment receipt">Receipt</Button>
                    {canConfirm && p.status !== 'voided' && <Button size="sm" variant="ghost" className="text-danger" onClick={() => { setToVoid(p); setVoidReason(''); }} icon={<Ban className="h-3.5 w-3.5" />} aria-label="Void payment">Void</Button>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <PaymentForm open={modalOpen} onClose={closeModal} onSaved={refreshAll} reservations={reservations || []} />
      <PaymentReceiptModal open={!!receiptRow} onClose={() => setReceiptRow(null)} payment={receiptRow} />
      <Modal
        open={!!toVoid}
        onClose={() => setToVoid(null)}
        title="Void this payment?"
        size="sm"
        description={toVoid ? `${toVoid.method} payment of ${fmtKES(toVoid.amount)} on ${toVoid.reservation_ref ?? 'this reservation'}${toVoid.reference ? ` (ref ${toVoid.reference})` : ''}.` : undefined}
        footer={<><Button variant="secondary" onClick={() => setToVoid(null)} disabled={voiding}>Cancel</Button><Button variant="danger" loading={voiding} disabled={voidReason.trim().length < 3} onClick={voidPayment}>Void payment</Button></>}
      >
        <p className="mb-3 text-sm text-ink-muted">Payments are never deleted. Voiding keeps the record and an audit entry, removes it from the paid total and recalculates the reservation balance and listing status.</p>
        <Field label="Reason" required help="For example: duplicate entry, M-Pesa reversal, cheque bounced, wrong reservation." htmlFor="void-reason">
          <Textarea id="void-reason" rows={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
        </Field>
      </Modal>
      {role === 'agent' && <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted"><Hourglass className="h-3.5 w-3.5" /> Payments you record stay Pending until a Manager, Accountant or Administrator confirms them. Only confirmed payments reduce the balance.</p>}
    </>
  );
}
