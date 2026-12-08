import { useState } from 'react';
import { BookPlus, Pencil, Trash2, BookOpen, Ban, CheckCircle2 } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate } from '../../lib/format';
import { del, put } from '../../lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Select, Spinner, StatusPill, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable, ReservationForm } from '../../components/portal/shared';

export default function ReservationsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<Reservation[]>('/reservations');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [toDelete, setToDelete] = useState<Reservation | null>(null);
  const [toCancel, setToCancel] = useState<Reservation | null>(null);
  const [filter, setFilter] = useState('open');

  const rows = (data || []).filter((r) => (filter === 'open' ? r.status !== 'cancelled' : filter === 'cancelled' ? r.status === 'cancelled' : true));
  const openValue = rows.filter((r) => r.status !== 'cancelled').reduce((s, r) => s + Number(r.total || 0), 0);
  const openPaid = rows.reduce((s, r) => s + Number(r.paid || 0), 0);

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
      <PageHeader title="Reservations" description="Agreed totals, payment plans and status. Stays and cars are checked for overlapping dates, blocked dates, minimum nights and insurance before saving." actions={can(role, 'write') ? <Button icon={<BookPlus className="h-4 w-4" />} onClick={() => { setEditing(null); setFormOpen(true); }}>New reservation</Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Open reservations</p><p className="tabular text-xl font-bold text-ink">{rows.filter((r) => r.status !== 'cancelled').length}</p></div>
        <div className="rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Agreed value</p><p className="tabular text-xl font-bold text-navy">{fmtKES(openValue)}</p></div>
        <div className="rounded-xl bg-white p-4 shadow-card ring-1 ring-line"><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Collected</p><p className="tabular text-xl font-bold text-brand-green">{fmtKES(openPaid)}</p></div>
      </div>
      <div className="mb-4 flex gap-1.5">
        {[['open', 'Open'], ['cancelled', 'Cancelled'], ['all', 'All']].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === value ? 'bg-navy text-white' : 'bg-white text-ink-muted ring-1 ring-line'}`}>{label}</button>
        ))}
      </div>
      {loading && <Spinner label="Loading reservations…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<BookOpen className="h-6 w-6" />} title="No reservations" message="Create a reservation for a client to record the agreed total, payment plan and deposits." />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Ref</Th><Th>Client</Th><Th>Listing</Th><Th>Dates</Th><Th>Total</Th><Th>Paid</Th><Th>Balance</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line hover:bg-mist/40">
                <Td className="tabular font-semibold text-ink">{r.ref}</Td>
                <Td>{r.client_name}</Td>
                <Td className="max-w-[200px]"><span className="block truncate">{r.listing_title}</span><span className="text-xs capitalize text-ink-muted">{r.listing_type}</span></Td>
                <Td className="text-xs text-ink-muted">{r.start_date ? <>{fmtDate(r.start_date)} → {fmtDate(r.end_date)}{r.nights ? <span className="block">{r.nights} {r.listing_type === 'car' ? 'days' : 'nights'}</span> : null}</> : 'One-off sale'}</Td>
                <Td className="tabular">{fmtKES(r.total)}</Td>
                <Td className="tabular text-brand-green">{fmtKES(r.paid)}</Td>
                <Td className="tabular font-semibold text-navy">{fmtKES(r.balance)}</Td>
                <Td><StatusPill status={r.status} /></Td>
                <Td>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {can(role, 'write') && <Button size="sm" variant="secondary" onClick={() => { setEditing(r); setFormOpen(true); }} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>}
                    {can(role, 'write') && r.status === 'reserved' && <Button size="sm" variant="whatsapp" onClick={() => setStatus(r, 'active')} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Activate</Button>}
                    {can(role, 'write') && ['reserved', 'active'].includes(r.status) && <Button size="sm" variant="ghost" onClick={() => setToCancel(r)} icon={<Ban className="h-3.5 w-3.5" />}>Cancel</Button>}
                    {can(role, 'write') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(r)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label={`Delete ${r.ref}`} />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <ReservationForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => reload()} initial={editing} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this reservation?" message={<>“{toDelete?.ref}” will be removed. The server refuses if payments are recorded — cancel it instead to keep the history.</>} confirmLabel="Delete reservation" />
      <ConfirmDialog
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={async () => { if (toCancel) await setStatus(toCancel, 'cancelled'); }}
        title="Cancel this reservation?"
        message={<>“{toCancel?.ref}” for {toCancel?.client_name} will be marked cancelled. Its dates become available again and payments stay recorded.</>}
        confirmLabel="Cancel reservation"
      />
      <Select className="hidden" aria-hidden /><Ban className="hidden" />
    </>
  );
}
