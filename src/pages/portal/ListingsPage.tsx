import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2, Upload, CheckCircle2, Undo2, CalendarRange, ImageOff, MapPinOff } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, ListingStatus, ListingType, Reservation } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate } from '../../lib/format';
import { typeLabel, LISTING_STATUSES, AGENT_STATUSES } from '../../lib/constants';
import { del, put } from '../../lib/api';
import { Avatar, Button, EmptyState, ErrorState, PageHeader, Spinner, StatusPill, Th, Td, Input, Select, Modal, Textarea, Field } from '../../components/ui';
import { ConfirmDialog, DataTable } from '../../components/portal/shared';
import { buildIcs, downloadIcs, parseIcs } from '../../lib/ics';
import { coverImage } from '../../components/public/listing-images';

function priceLine(l: Listing) {
  if (l.type === 'stay') return l.nightly_rate ? `${fmtKES(l.nightly_rate)}/night` : '—';
  if (l.type === 'car') return l.daily_rate ? `${fmtKES(l.daily_rate)}/day` : '—';
  return l.show_price ? fmtKES(l.price) : 'Price on request';
}

export default function ListingsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<Listing[]>('/listings');
  const { data: reservations } = useFetch<Reservation[]>(can(role, 'viewReservations') ? '/reservations' : null);
  const [type, setType] = useState<'all' | ListingType>('all');
  const [status, setStatus] = useState<'all' | ListingStatus>('all');
  const [q, setQ] = useState('');
  const [toDelete, setToDelete] = useState<Listing | null>(null);
  const [icsFor, setIcsFor] = useState<Listing | null>(null);
  const [icsText, setIcsText] = useState('');

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || []).filter((l) => (type === 'all' || l.type === type) && (status === 'all' || l.status === status) && (!term || `${l.title} ${l.location} ${l.ref}`.toLowerCase().includes(term)));
  }, [data, type, status, q]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: (data || []).length };
    for (const l of data || []) c[l.type] = (c[l.type] || 0) + 1;
    return c;
  }, [data]);

  const changeStatus = async (listing: Listing, next: ListingStatus) => {
    try {
      await put('/listings', { id: listing.id, status: next });
      toast(next === 'published' ? `"${listing.title}" is now live on the website.` : next === 'pending' ? 'Submitted for approval. Admin has been notified.' : `Status set to ${next}.`);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the listing.', 'error');
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/listings', { id: toDelete.id });
      toast('Listing deleted.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the listing.', 'error');
    }
  };

  const exportIcs = async (listing: Listing) => {
    try {
      const own = (reservations || []).filter((r) => r.listing_id === listing.id);
      downloadIcs(`${listing.ref || 'stay'}.ics`, buildIcs(listing.title, listing.blocked_dates || [], own));
      toast('Calendar file downloaded.');
    } catch {
      toast('Could not export the calendar.', 'error');
    }
  };

  const writable = can(role, 'write');
  const opsWritable = can(role, 'updateOperations');
  const isCaretaker = role === 'caretaker';

  return (
    <>
      <PageHeader
        title="Listings"
        description={
          role === 'agent'
            ? 'Your listings across land, houses, short stays and car hire. Submit for approval when ready — Admin publishes.'
            : isCaretaker
              ? 'Operational & fleet care view: update maintenance status, vehicle mileage, service dates and site access notes.'
              : role === 'viewer'
                ? 'Read-only directory of properties, stays and vehicles.'
                : 'All listings across the four business lines. Publish approved listings; returned listings go back to draft with a note.'
        }
        actions={
          writable ? (
            <Button to="/portal/listings/new" icon={<Plus className="h-4 w-4" />}>
              Add listing
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-white p-1">
          {(['all', 'land', 'house', 'stay', 'car'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${type === t ? 'bg-navy text-white' : 'text-ink-muted hover:text-ink'}`}
            >
              {t === 'all' ? 'All' : typeLabel(t)} <span className="tabular opacity-75">{counts[t] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, area or ref" className="h-10 sm:w-56" aria-label="Search listings" />
          <Select value={status} onChange={(e) => setStatus(e.target.value as 'all' | ListingStatus)} className="h-10 sm:w-40" aria-label="Filter by status">
            <option value="all">All statuses</option>
            {LISTING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
      </div>

      {loading && <Spinner label="Loading listings…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState
          icon={<ImageOff className="h-6 w-6" />}
          title={data?.length ? 'No listings match these filters' : 'No listings yet'}
          message={data?.length ? 'Try a different type, status or search term.' : 'Add your first land, house, stay or vehicle listing.'}
          action={writable ? <Button to="/portal/listings/new" icon={<Plus className="h-4 w-4" />}>Add listing</Button> : undefined}
        />
      )}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead>
            <tr>
              <Th>Listing</Th>
              <Th>Type</Th>
              <Th className="hidden md:table-cell">Location</Th>
              {!isCaretaker && <Th>Price / rate</Th>}
              <Th>Status</Th>
              <Th className="hidden lg:table-cell">Agent</Th>
              <Th className="hidden md:table-cell">Updated</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => {
              const gaps = [!(l.photos || []).length ? 'photo' : null, l.lat == null ? 'pin' : null].filter(Boolean);
              const editableRow = writable || opsWritable;
              return (
                <tr key={l.id} className="border-t border-line hover:bg-mist/40">
                  <Td>
                    {editableRow ? (
                      <Link to={`/portal/listings/${l.id}/edit`} className="flex items-center gap-3">
                        <img src={coverImage(l)} alt="" className="h-11 w-14 shrink-0 rounded-md object-cover" />
                        <span className="min-w-0">
                          <span className="block max-w-[260px] truncate font-semibold text-ink">{l.title}</span>
                          <span className="flex items-center gap-2 text-xs text-ink-muted">
                            <span className="tabular font-mono">{l.ref}</span>
                            {l.is_sample && <span className="font-semibold text-amber-700">· Sample</span>}
                            {gaps.length > 0 && (
                              <span className="flex items-center gap-0.5 text-brand-amber" title={`Missing: ${gaps.join(', ')}`}>
                                {gaps.includes('photo') && <ImageOff className="h-3.5 w-3.5" />}
                                {gaps.includes('pin') && <MapPinOff className="h-3.5 w-3.5" />}
                              </span>
                            )}
                          </span>
                        </span>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3">
                        <img src={coverImage(l)} alt="" className="h-11 w-14 shrink-0 rounded-md object-cover" />
                        <span className="min-w-0">
                          <span className="block max-w-[260px] truncate font-semibold text-ink">{l.title}</span>
                          <span className="flex items-center gap-2 text-xs text-ink-muted">
                            <span className="tabular font-mono">{l.ref}</span>
                            {l.is_sample && <span className="font-semibold text-amber-700">· Sample</span>}
                          </span>
                        </span>
                      </div>
                    )}
                  </Td>
                  <Td><span className="text-xs font-semibold text-ink-muted">{typeLabel(l.type)}</span></Td>
                  <Td className="hidden max-w-[180px] truncate text-ink-muted md:table-cell">{l.location}</Td>
                  {!isCaretaker && <Td className="tabular font-semibold text-navy">{priceLine(l)}</Td>}
                  <Td><StatusPill status={l.status} /></Td>
                  <Td className="hidden lg:table-cell">{l.agent_name ? <span className="flex items-center gap-2 text-sm"><Avatar name={l.agent_name} size={24} /> {l.agent_name}</span> : '—'}</Td>
                  <Td className="hidden text-xs text-ink-muted md:table-cell">{fmtDate(l.updated_at?.slice(0, 10))}</Td>
                  <Td>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {editableRow && (
                        <Button size="sm" variant="secondary" to={`/portal/listings/${l.id}/edit`} icon={<Pencil className="h-3.5 w-3.5" />}>
                          {isCaretaker ? 'Maintenance' : 'Edit'}
                        </Button>
                      )}
                      {can(role, 'publish') && l.status === 'pending' && (
                        <Button size="sm" variant="whatsapp" onClick={() => changeStatus(l, 'published')} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                          Publish
                        </Button>
                      )}
                      {role === 'agent' && l.status === 'draft' && AGENT_STATUSES.includes('pending') && (
                        <Button size="sm" variant="secondary" onClick={() => changeStatus(l, 'pending')} icon={<Upload className="h-3.5 w-3.5" />}>
                          Submit
                        </Button>
                      )}
                      {can(role, 'publish') && l.status === 'published' && (
                        <Button size="sm" variant="ghost" onClick={() => changeStatus(l, 'draft')} icon={<Undo2 className="h-3.5 w-3.5" />}>
                          Unpublish
                        </Button>
                      )}
                      {writable && l.type === 'stay' && (
                        <Button size="sm" variant="ghost" onClick={() => setIcsFor(l)} icon={<CalendarRange className="h-3.5 w-3.5" />}>
                          .ics
                        </Button>
                      )}
                      {writable && (
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(l)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label={`Delete ${l.title}`}>
                          Delete
                        </Button>
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        title="Delete this listing?"
        message={
          <>
            <strong className="text-ink">“{toDelete?.title}”</strong> will be permanently removed. If it is linked to enquiries, viewings or reservations the server will refuse and explain what to move first — you can archive it instead.
          </>
        }
        confirmLabel="Delete listing"
      />

      <Modal
        open={!!icsFor}
        onClose={() => { setIcsFor(null); setIcsText(''); }}
        title={icsFor ? `Calendar · ${icsFor.title}` : 'Calendar'}
        description="Export reservations and blocked dates as a calendar file, or paste Airbnb / Booking.com .ics text to block those dates."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIcsText('')}>Clear</Button>
            <Button
              variant="secondary"
              disabled={!icsText.trim()}
              onClick={async () => {
                if (!icsFor) return;
                const ranges = parseIcs(icsText);
                if (!ranges.length) { toast('No events found in that calendar text.', 'error'); return; }
                try {
                  const merged = [...(icsFor.blocked_dates || []), ...ranges.filter((r) => !(icsFor.blocked_dates || []).some((b) => b.start === r.start && b.end === r.end))];
                  await put('/listings', { id: icsFor.id, blocked_dates: merged });
                  toast(`${ranges.length} blocked range${ranges.length > 1 ? 's' : ''} imported.`);
                  reload();
                  setIcsFor(null);
                  setIcsText('');
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Import failed.', 'error');
                }
              }}
            >
              Import as blocked dates
            </Button>
            <Button onClick={() => icsFor && exportIcs(icsFor)}>Download .ics</Button>
          </>
        }
      >
        <Field label="Paste .ics text (optional)" htmlFor="ics-text">
          <Textarea id="ics-text" rows={7} value={icsText} onChange={(e) => setIcsText(e.target.value)} placeholder={'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:20270105\nDTEND;VALUE=DATE:20270109\nEND:VEVENT\nEND:VCALENDAR'} />
        </Field>
        <div className="mt-3 text-xs text-ink-muted">Currently blocked: {(icsFor?.blocked_dates || []).length ? icsFor!.blocked_dates!.map((r) => `${r.start} → ${r.end}`).join(', ') : 'none'}</div>
      </Modal>
    </>
  );
}
