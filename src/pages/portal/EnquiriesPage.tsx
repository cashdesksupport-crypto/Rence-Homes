import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, Trash2, Mail, Phone, CalendarDays, CalendarPlus, Search, MessageSquare, Pencil, Plus } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Enquiry } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtDateTime } from '../../lib/format';
import { del, put } from '../../lib/api';
import { Avatar, Button, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, StatusPill } from '../../components/ui';
import { ConfirmDialog, EnquiryForm, ViewingForm } from '../../components/portal/shared';
import { useStaffOptions } from '../../components/portal/reference-data';

const STATUSES = ['new', 'contacted', 'viewing scheduled', 'negotiating', 'won', 'lost'];

export default function EnquiriesPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch<Enquiry[]>('/enquiries');
  const staff = useStaffOptions();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Enquiry | null>(null);
  const [viewingTarget, setViewingTarget] = useState<{ clientId: number; listingId?: number } | null>(null);
  const [toDelete, setToDelete] = useState<Enquiry | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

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
    return (data || []).filter((e) => (status === 'all' || e.status === status) && (!term || `${e.name} ${e.phone} ${e.listing_title ?? ''} ${e.notes ?? ''}`.toLowerCase().includes(term)));
  }, [data, status, q]);

  const update = async (e: Enquiry, patch: Record<string, unknown>, message: string) => {
    setBusyId(e.id);
    try {
      await put('/enquiries', { id: e.id, ...patch });
      toast(message);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the enquiry.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const convert = async (e: Enquiry) => {
    setBusyId(e.id);
    try {
      const res = await put<{ client: { id: number } }>('/enquiries', { id: e.id, action: 'convert' });
      toast('Client record created from this enquiry.');
      navigate(`/portal/clients/${res.client.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not convert the enquiry.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/enquiries', { id: toDelete.id });
      toast('Enquiry deleted.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete.', 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Leads from the website and staff referrals. Assign, follow up, and convert qualified leads into clients."
        actions={
          can(role, 'write') ? (
            <>
              <Button to="/portal/clients" variant="secondary" icon={<UserPlus className="h-4 w-4" />}>Clients directory</Button>
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditing(null); setFormOpen(true); }}>Add enquiry</Button>
            </>
          ) : undefined
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or listing" className="pl-9" aria-label="Search enquiries" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44" aria-label="Filter by status">
          <option value="all">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>

      {loading && <Spinner label="Loading enquiries…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No enquiries"
          message={data?.length ? 'Nothing matches these filters.' : 'Website leads and phone/walk-in enquiries logged by staff appear here.'}
          action={!data?.length && can(role, 'write') ? <Button onClick={() => { setEditing(null); setFormOpen(true); }}>Add enquiry</Button> : undefined}
        />
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((e) => (
            <article key={e.id} className="rounded-xl border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar name={e.name} size={34} />
                    <div>
                      <p className="text-sm font-bold text-ink">{e.name}</p>
                      <p className="tabular text-xs text-ink-muted">
                        {fmtDateTime(e.created_at)} · {e.source === 'website' ? 'Website' : e.source === 'whatsapp' ? 'WhatsApp' : 'Added by staff'}
                        {e.agent_name ? ` · ${e.agent_name}` : ' · Unassigned'}
                      </p>
                    </div>
                    <StatusPill status={e.status} className="ml-1" />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink">“{e.message || 'No message.'}”</p>
                  {e.notes && (
                    <p className="mt-2 rounded-lg bg-mist px-3 py-2 text-xs text-ink-muted">
                      <strong className="text-ink">Notes:</strong> {e.notes}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <a href={`tel:${(e.phone || '').replace(/\D/g, '')}`} className="flex items-center gap-1 font-semibold text-navy hover:underline"><Phone className="h-3.5 w-3.5" /> <span className="tabular">{e.phone}</span></a>
                    {e.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {e.email}</span>}
                    {e.listing_title && <span className="flex items-center gap-1">Listing: <span className="font-medium text-ink">{e.listing_title}</span></span>}
                    {(e.preferred_start || e.preferred_end) && <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {e.preferred_start} → {e.preferred_end}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-2 lg:w-64">
                  <Select value={e.status} onChange={(ev) => update(e, { status: ev.target.value }, 'Status updated.')} aria-label="Enquiry status" disabled={busyId === e.id}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                  {can(role, 'assignAgents') && (
                    <Select value={e.agent_id ?? ''} onChange={(ev) => { if (ev.target.value) update(e, { agent_id: Number(ev.target.value) }, 'Enquiry assigned. The agent has been notified.'); }} aria-label="Assigned agent" disabled={busyId === e.id}>
                      <option value="">Assign to…</option>
                      {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
                    </Select>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {can(role, 'write') && (
                      <Button size="sm" variant="whatsapp" className="flex-1" loading={busyId === e.id} disabled={!!e.converted_client_id} onClick={() => convert(e)} icon={<UserPlus className="h-3.5 w-3.5" />}>
                        {e.converted_client_id ? 'Converted' : 'Convert'}
                      </Button>
                    )}
                    {e.converted_client_id && <Button size="sm" variant="secondary" to={`/portal/clients/${e.converted_client_id}`}>Open client</Button>}
                    {e.converted_client_id && can(role, 'write') && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setViewingTarget({ clientId: e.converted_client_id!, listingId: e.listing_id ?? undefined })}
                        icon={<CalendarPlus className="h-3.5 w-3.5" />}
                        aria-label="Schedule viewing"
                      >
                        Viewing
                      </Button>
                    )}
                    {can(role, 'write') && (
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(e); setFormOpen(true); }} icon={<Pencil className="h-3.5 w-3.5" />} aria-label="Edit notes">
                        Notes
                      </Button>
                    )}
                    {can(role, 'write') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(e)} aria-label="Delete enquiry" icon={<Trash2 className="h-3.5 w-3.5" />} />}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <EnquiryForm open={modalOpen} onClose={closeModal} onSaved={() => reload()} initial={wantsNew ? null : editing} />
      <ViewingForm
        open={!!viewingTarget}
        onClose={() => setViewingTarget(null)}
        onSaved={() => { if (editing) reload(); }}
        defaultClientId={viewingTarget?.clientId}
        defaultListingId={viewingTarget?.listingId}
      />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this enquiry?" message={<>The enquiry from <strong className="text-ink">{toDelete?.name}</strong> will be removed. If it has already been converted to a client, the client record stays.</>} confirmLabel="Delete enquiry" />
    </>
  );
}
