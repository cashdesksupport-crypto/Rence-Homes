import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookPlus, Pencil, Trash2, BookOpen, Ban, CheckCircle2, CreditCard, FileText, Search } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate } from '../../lib/format';
import { del, put } from '../../lib/api';
import { Button, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Stat, StatusPill, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable, DealStatementModal, InstalmentStatusLine, PaymentForm, ReservationForm } from '../../components/portal/shared';

export default function ReservationsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch<Reservation[]>('/reservations');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [statementRow, setStatementRow] = useState<Reservation | null>(null);
  const [payReservationId, setPayReservationId] = useState<number | undefined>(undefined);
  const [payOpen, setPayOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Reservation | null>(null);
  const [toCancel, setToCancel] = useState<Reservation | null>(null);
  const [filter, setFilter] = useState('open');
  const [lineType, setLineType] = useState('all');
  const [q, setQ] = useState('');

  const wantsNew = searchParams.get('new') === '1' && can(role, 'write');
  const modalOpen = formOpen || wantsNew;
  const closeModal = () => {
    setFormOpen(false);
    setEditing(null);
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || []).filter((r) => {
      const statusMatch = filter === 'open' ? r.status !== 'cancelled' : filter === 'cancelled' ? r.status === 'cancelled' : filter === 'overdue' ? Boolean(r.overdue) : true;
      const typeMatch = lineType === 'all' || r.listing_type === lineType;
      const searchMatch = !term || `${r.ref} ${r.client_name ?? ''} ${r.listing_title ?? ''} ${r.agent_name ?? ''}`.toLowerCase().includes(term);
      return statusMatch && typeMatch && searchMatch;
    });
  }, [data, filter, lineType, q]);

  const nonCancelled = rows.filter((r) => r.status !== 'cancelled');
  const openValue = nonCancelled.reduce((s, r) => s + Number(r.total || 0), 0);
  const openPaid = nonCancelled.reduce((s, r) => s + Number(r.paid || 0), 0);
  const openBalance = nonCancelled.reduce((s, r) => s + Number(r.balance || 0), 0);
  const commissionEarned = nonCancelled.reduce((s, r) => s + Number(r.commission_earned || 0), 0);
  const collectionRate = openValue > 0 ? Math.min(100, Math.round((openPaid / openValue) * 100)) : 0;

  const setStatus = async (r: Reservation, status: string) => {
    try {
      await put('/reservations', { id: r.id, status });
      toast(`Reservation ${r.ref} marked ${status}.`);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the reservation.', 'error');
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/reservations', { id: toDelete.id });
      toast('Reservation deleted.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the reservation.', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Sales & Reservations" description="Agreed totals, discounts, payment plans and commissions calculate automatically whenever a sale or payment is logged." actions={can(role, 'write') ? <Button icon={<BookPlus className="h-4 w-4" />} onClick={() => { setEditing(null); setFormOpen(true); }}>Log sale / reservation</Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Sales / Bookings" value={nonCancelled.length} hint={`${nonCancelled.filter((r) => r.status === 'completed').length} completed`} tone="slate" />
        <Stat label="Net agreed value" value={fmtKES(openValue)} tone="navy" />
        <Stat label={`Collected (${collectionRate}%)`} value={fmtKES(openPaid)} tone="green" />
        <Stat label="Balance due" value={fmtKES(openBalance)} tone="red" />
        <Stat label="Commission earned" value={fmtKES(commissionEarned)} tone="slate" />
      </div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex gap-1 self-start rounded-lg border border-line bg-white p-1">
          {[['open', 'Open & Completed'], ['overdue', `Overdue (${(data || []).filter((r) => r.overdue).length})`], ['cancelled', 'Cancelled'], ['all', 'All']].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${filter === value ? 'bg-navy text-white' : 'text-ink-muted hover:text-ink'}`}>{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ref, client, listing…" className="pl-9" aria-label="Search reservations" />
          </div>
          <Select value={lineType} onChange={(e) => setLineType(e.target.value)} className="w-36" aria-label="Filter by business line">
            <option value="all">All lines</option>
            <option value="land">Land</option>
            <option value="house">Houses</option>
            <option value="stay">Short stays</option>
            <option value="car">Car hire</option>
          </Select>
        </div>
      </div>
      {loading && <Spinner label="Loading reservations…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No reservations"
          message={data?.length ? 'Nothing matches these filters.' : 'Create a reservation for a client to record the agreed total, payment plan and deposits.'}
        />
      )}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Ref</Th><Th>Client</Th><Th>Listing</Th><Th className="hidden lg:table-cell">Agent</Th><Th>Dates / Plan</Th><Th>Total</Th><Th>Paid (%)</Th><Th>Balance</Th><Th>Commission</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const pct = r.collection_pct ?? (r.total > 0 ? Math.min(100, Math.round((Number(r.paid || 0) / Number(r.total || 1)) * 100)) : 0);
              return (
                <tr key={r.id} className="border-t border-line hover:bg-mist/40">
                  <Td className="tabular font-mono text-xs font-semibold text-ink">{r.ref}</Td>
                  <Td>{r.client_name}</Td>
                  <Td className="max-w-[200px]"><span className="block truncate">{r.listing_title}</span><span className="text-xs capitalize text-ink-muted">{r.listing_type}</span></Td>
                  <Td className="hidden text-xs text-ink-muted lg:table-cell">{r.agent_name ?? '—'}</Td>
                  <Td className="text-xs text-ink-muted">
                    {r.end_date ? <>{fmtDate(r.start_date)} → {fmtDate(r.end_date)}{r.nights ? <span className="block">{r.nights} {r.listing_type === 'car' ? 'days' : 'nights'}</span> : null}</> : r.instalment_months ? `${r.instalment_months}-month plan from ${fmtDate(r.plan_start_date ?? r.start_date)}` : 'One-off sale'}
                    {r.instalment_months ? <span className="block text-[11px] font-semibold text-navy">{fmtKES(r.instalment_amount ?? 0)}/mo</span> : null}
                    <InstalmentStatusLine reservation={r} />
                  </Td>
                  <Td className="tabular">
                    {fmtKES(r.total)}
                    {(r.discount ?? 0) > 0 && <span className="block text-[11px] text-ink-muted">−{fmtKES(r.discount)} disc.</span>}
                  </Td>
                  <Td className="min-w-[120px]">
                    <span className="tabular font-semibold text-brand-green">{fmtKES(r.paid)}</span>
                    <span className="ml-1 text-[11px] text-ink-muted">({pct}%)</span>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-mist">
                      <div className="h-1.5 rounded-full bg-brand-green" style={{ width: `${pct}%` }} />
                    </div>
                  </Td>
                  <Td className="tabular font-semibold text-navy">{fmtKES(r.balance)}{(r.pending_paid ?? 0) > 0 && <span className="block text-[11px] font-normal text-amber-700">{fmtKES(r.pending_paid ?? 0)} pending</span>}</Td>
                  <Td className="tabular text-xs">
                    {(r.commission_rate ?? 0) > 0 ? (
                      <>
                        <span className="font-semibold text-ink">{fmtKES(r.commission_earned ?? 0)}</span>
                        <span className="block text-[11px] text-ink-muted">{r.commission_rate}% ({fmtKES(r.commission_total ?? 0)})</span>
                      </>
                    ) : '—'}
                  </Td>
                  <Td><StatusPill status={r.status} /></Td>
                  <Td>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setStatementRow(r)} icon={<FileText className="h-3.5 w-3.5" />} aria-label={`Statement for ${r.ref}`}>Statement</Button>
                      {can(role, 'recordPayments') && r.status !== 'cancelled' && Number(r.balance || 0) > 0 && (
                        <Button size="sm" variant="whatsapp" onClick={() => { setPayReservationId(r.id); setPayOpen(true); }} icon={<CreditCard className="h-3.5 w-3.5" />}>Pay</Button>
                      )}
                      {can(role, 'write') && <Button size="sm" variant="secondary" onClick={() => { setEditing(r); setFormOpen(true); }} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>}
                      {can(role, 'write') && r.status === 'reserved' && <Button size="sm" variant="secondary" onClick={() => setStatus(r, 'active')} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Activate</Button>}
                      {can(role, 'write') && ['reserved', 'active'].includes(r.status) && <Button size="sm" variant="ghost" onClick={() => setToCancel(r)} icon={<Ban className="h-3.5 w-3.5" />}>Cancel</Button>}
                      {can(role, 'write') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(r)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label={`Delete ${r.ref}`} />}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
      <ReservationForm open={modalOpen} onClose={closeModal} onSaved={() => reload()} initial={wantsNew ? null : editing} />
      <PaymentForm open={payOpen} onClose={() => setPayOpen(false)} onSaved={() => reload()} reservations={data || []} defaultReservationId={payReservationId} />
      <DealStatementModal open={!!statementRow} onClose={() => setStatementRow(null)} reservation={statementRow} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this reservation?" message={<>“{toDelete?.ref}” will be removed. The server refuses if payments are recorded — cancel it instead to keep the history.</>} confirmLabel="Delete reservation" />
      <ConfirmDialog
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={async () => { if (toCancel) await setStatus(toCancel, 'cancelled'); }}
        title="Cancel this reservation?"
        message={<>“{toCancel?.ref}” for {toCancel?.client_name} will be marked cancelled. Its dates become available again and payments stay recorded.</>}
        confirmLabel="Cancel reservation"
      />
    </>
  );
}
