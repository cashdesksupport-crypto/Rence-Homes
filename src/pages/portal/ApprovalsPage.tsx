import { useState } from 'react';
import { CheckCircle2, Undo2, Pencil, ImageOff, MapPinOff, Hourglass } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing } from '../../lib/types';
import { useToast } from '../../contexts/ToastContext';
import { fmtKES, fmtDate } from '../../lib/format';
import { post } from '../../lib/api';
import { Button, EmptyState, ErrorState, Modal, PageHeader, Spinner, StatusPill, Textarea, Avatar, Field } from '../../components/ui';
import { coverImage } from '../../components/public/listing-images';
import { typeLabel } from '../../lib/constants';
import { useNavigate } from 'react-router-dom';

function priceLine(l: Listing) {
  if (l.type === 'stay') return l.nightly_rate ? `${fmtKES(l.nightly_rate)}/night` : 'Rate missing';
  if (l.type === 'car') return l.daily_rate ? `${fmtKES(l.daily_rate)}/day` : 'Rate missing';
  return l.show_price ? fmtKES(l.price) : 'Price on request';
}

export default function ApprovalsPage() {
  const { data, loading, error, reload } = useFetch<Listing[]>('/approvals');
  const { toast } = useToast();
  const navigate = useNavigate();
  const [returning, setReturning] = useState<Listing | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const publish = async (l: Listing) => {
    setBusy(true);
    try {
      await post('/approvals', { id: l.id, action: 'publish' });
      toast(`"${l.title}" is now live on the website. The agent has been notified.`);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not publish.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const sendBack = async () => {
    if (!returning) return;
    setBusy(true);
    try {
      await post('/approvals', { id: returning.id, action: 'return', note });
      toast('Listing returned to draft with your note.');
      setReturning(null);
      setNote('');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not return the listing.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Approvals" description="Listings submitted by agents. Review photos, price, description and location, then publish or return with a note." />
      {loading && <Spinner label="Loading approvals…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && (data || []).length === 0 && (
        <EmptyState icon={<Hourglass className="h-6 w-6" />} title="Nothing waiting for approval" message="When an agent submits a listing, it appears here and you get a notification." />
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        {!(loading || error) && (data || []).map((l) => {
          const gaps = [!(l.photos || []).length ? 'photos' : null, l.lat == null ? 'location pin' : null].filter(Boolean);
          return (
            <article key={l.id} className="overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-line">
              <div className="flex gap-4 p-4">
                <img src={coverImage(l)} alt="" className="h-24 w-32 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={l.status} />
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{typeLabel(l.type)}</span>
                    <span className="tabular text-xs text-ink-muted">{l.ref}</span>
                  </div>
                  <h2 className="mt-1 line-clamp-2 font-semibold text-ink">{l.title}</h2>
                  <p className="mt-0.5 text-xs text-ink-muted">{l.location}</p>
                  <p className="tabular mt-1 text-sm font-bold text-navy">{priceLine(l)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-mist/50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <Avatar name={l.agent_name} size={24} /> {l.agent_name} · {fmtDate(l.updated_at?.slice(0, 10))}
                  {gaps.length > 0 && (
                    <span className="ml-2 flex items-center gap-1 rounded bg-brand-amber/15 px-2 py-0.5 font-semibold text-amber-700">
                      {gaps.includes('photos') && <ImageOff className="h-3.5 w-3.5" />}{gaps.includes('location pin') && <MapPinOff className="h-3.5 w-3.5" />}
                      Missing {gaps.join(' & ')}
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" to={`/portal/listings/${l.id}/edit`} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setReturning(l); setNote(''); }} icon={<Undo2 className="h-3.5 w-3.5" />}>Return</Button>
                  <Button size="sm" variant="whatsapp" loading={busy} onClick={() => publish(l)} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Publish</Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={!!returning}
        onClose={() => setReturning(null)}
        title="Return to draft"
        description={returning ? `“${returning.title}” goes back to ${returning.agent_name ?? 'the agent'} as a draft.` : undefined}
        footer={<><Button variant="secondary" onClick={() => setReturning(null)}>Cancel</Button><Button variant="danger" loading={busy} disabled={!note.trim()} onClick={sendBack}>Return with note</Button></>}
      >
        <Field label="Note for the agent" required help="Say what needs to change — for example: add the exact map pin, confirm the price, or replace the photos." htmlFor="return-note">
          <Textarea id="return-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Please add a location pin and confirm the cash price before resubmitting." />
        </Field>
      </Modal>
      <div className="mt-6 text-sm text-ink-muted">
        Need to review something that is not pending? Open <button type="button" onClick={() => navigate('/portal/listings')} className="font-semibold text-navy hover:underline">Listings</button> to edit any record before publishing.
      </div>
    </>
  );
}
