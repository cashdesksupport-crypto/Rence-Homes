import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarPlus, Trash2, Pencil, CalendarCheck, MessageCircle, Phone } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Viewing } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtDate, todayISO } from '../../lib/format';
import { waLink } from '../../lib/links';
import { del, put } from '../../lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Spinner, StatusPill, Select, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable, ViewingForm } from '../../components/portal/shared';

export default function ViewingsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch<Viewing[]>('/viewings');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Viewing | null>(null);
  const [toDelete, setToDelete] = useState<Viewing | null>(null);
  const [filter, setFilter] = useState('upcoming');

  const wantsNew = searchParams.get('new') === '1' && can(role, 'write');
  const modalOpen = addOpen || wantsNew;
  const closeModal = () => {
    setAddOpen(false);
    setEditing(null);
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  };

  const rows = useMemo(() => {
    const today = todayISO();
    const list = (data || []).filter((v) => (filter === 'upcoming' ? v.date >= today && ['scheduled', 'confirmed'].includes(v.status) : filter === 'past' ? v.date < today || ['completed', 'cancelled', 'no show'].includes(v.status) : true));
    return [...list].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [data, filter]);

  const setStatus = async (v: Viewing, status: string) => {
    try {
      await put('/viewings', { id: v.id, status });
      toast('Viewing updated.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the viewing.', 'error');
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/viewings', { id: toDelete.id });
      toast('Viewing deleted.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the viewing.', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Viewings" description="Site visits for land, houses and short stays. Confirm the day before and update the outcome afterwards." actions={can(role, 'write') ? <Button icon={<CalendarPlus className="h-4 w-4" />} onClick={() => { setEditing(null); setAddOpen(true); }}>Schedule viewing</Button> : undefined} />
      <div className="mb-4 flex gap-1.5">
        {[['upcoming', 'Upcoming'], ['past', 'Past'], ['all', 'All']].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === value ? 'bg-navy text-white' : 'bg-white text-ink-muted ring-1 ring-line'}`}>{label}</button>
        ))}
      </div>
      {loading && <Spinner label="Loading viewings…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title={filter === 'upcoming' ? 'No upcoming viewings' : 'No viewings'} message="Schedule a viewing from a client record or with the button above." />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead><tr><Th>Date & time</Th><Th>Client</Th><Th>Listing</Th><Th>Agent</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v.id} className="border-t border-line hover:bg-mist/40">
                <Td><span className="block font-semibold text-ink">{fmtDate(v.date)}</span><span className="tabular text-xs text-ink-muted">{v.time}</span></Td>
                <Td>
                  <span className="block font-semibold text-ink">{v.client_name}</span>
                  {can(role, 'write') && (
                    <span className="flex gap-2 text-xs text-ink-muted">
                      <a href={waLink('', `Hello ${v.client_name?.split(' ')[0] ?? ''}, your viewing for "${v.listing_title}" is confirmed for ${fmtDate(v.date)} at ${v.time}.`)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-green hover:underline"><MessageCircle className="h-3.5 w-3.5" /> Confirm on WhatsApp</a>
                    </span>
                  )}
                </Td>
                <Td className="max-w-[220px] truncate">{v.listing_title}</Td>
                <Td>{v.agent_name ?? '—'}</Td>
                <Td>
                  {can(role, 'write') ? (
                    <Select value={v.status} onChange={(e) => setStatus(v, e.target.value)} className="h-9 w-36 text-xs" aria-label="Viewing status">
                      {['scheduled', 'confirmed', 'completed', 'cancelled', 'no show'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  ) : (
                    <StatusPill status={v.status} />
                  )}
                </Td>
                <Td>
                  <div className="flex justify-end gap-1.5">
                    {can(role, 'write') && <Button size="sm" variant="ghost" onClick={() => { setEditing(v); setAddOpen(true); }} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>}
                    {can(role, 'write') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(v)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label="Delete viewing" />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <ViewingForm open={modalOpen} onClose={closeModal} onSaved={() => reload()} initial={wantsNew ? null : editing} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this viewing?" message={<>The viewing for <strong className="text-ink">{toDelete?.client_name}</strong> on {fmtDate(toDelete?.date)} will be removed.</>} confirmLabel="Delete viewing" />
      <Phone className="hidden" />
    </>
  );
}
