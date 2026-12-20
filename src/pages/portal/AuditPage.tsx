import { useMemo, useState } from 'react';
import { Download, FilterX } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { AuditEntry } from '../../lib/types';
import { downloadFile } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import { fmtDateTime, fmtShort, todayISO } from '../../lib/format';
import { Button, ErrorState, Field, Input, PageHeader, Select, Spinner, Th, Td } from '../../components/ui';
import { DataTable } from '../../components/portal/shared';

interface AuditMeta {
  actions: string[];
  entities: string[];
  actors: { id: number; name: string }[];
}

const label = (s: string) => s.replace(/[._]/g, ' ');

function detailText(d: Record<string, unknown>) {
  const changes = d.changes as Record<string, { from: number | null; to: number | null }> | undefined;
  if (changes?.price) return null;
  const parts: string[] = [];
  if (typeof d.from === 'string' && typeof d.to === 'string') parts.push(`${d.from} → ${d.to}`);
  else if (typeof d.status === 'string') parts.push(`status: ${d.status}`);
  if (typeof d.method === 'string') parts.push(d.method);
  if (typeof d.amount === 'number') parts.push(`KES ${d.amount.toLocaleString()}`);
  if (typeof d.reason === 'string') parts.push(`reason: ${d.reason}`);
  if (typeof d.note === 'string' && d.note) parts.push(`note: ${d.note}`);
  return parts.length ? parts.join(' · ') : '—';
}

export default function AuditPage() {
  const { toast } = useToast();
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exporting, setExporting] = useState(false);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (entity) p.set('entity', entity);
    if (action) p.set('action', action);
    if (actor) p.set('actor', actor);
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    return p.toString();
  }, [entity, action, actor, from, to]);
  const rangeInvalid = Boolean(from && to && from > to);

  const { data: meta } = useFetch<AuditMeta>('/audit?meta=1');
  const { data, loading, error, reload } = useFetch<AuditEntry[]>(rangeInvalid ? null : `/audit?limit=500${params ? `&${params}` : ''}`);
  const filtered = Boolean(params);

  const clear = () => {
    setEntity('');
    setAction('');
    setActor('');
    setFrom('');
    setTo('');
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile(`/audit?format=csv${params ? `&${params}` : ''}`, `rence-audit-log-${todayISO()}.csv`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not export the audit log.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who changed what and when — listings, prices, clients, reservations, payments and team changes. Entries are read-only and cannot be deleted."
        actions={<Button variant="secondary" icon={<Download className="h-4 w-4" />} loading={exporting} disabled={rangeInvalid} onClick={exportCsv}>Export CSV</Button>}
      />
      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Staff member" htmlFor="au-actor">
          <Select id="au-actor" value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Everyone</option>
            <option value="system">System / website</option>
            {(meta?.actors || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label="Record type" htmlFor="au-entity">
          <Select id="au-entity" value={entity} onChange={(e) => setEntity(e.target.value)}>
            <option value="">All records</option>
            {(meta?.entities || []).map((e) => <option key={e} value={e}>{e}</option>)}
          </Select>
        </Field>
        <Field label="Action" htmlFor="au-action">
          <Select id="au-action" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {(meta?.actions || []).filter((a) => !entity || a.startsWith(entity.replace(/s$/, '').replace(/ie$/, 'y'))).map((a) => <option key={a} value={a}>{label(a)}</option>)}
          </Select>
        </Field>
        <Field label="From" htmlFor="au-from">
          <Input id="au-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} invalid={rangeInvalid} />
        </Field>
        <Field label="To" htmlFor="au-to" error={rangeInvalid ? 'Must be on or after From.' : undefined}>
          <Input id="au-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} invalid={rangeInvalid} />
        </Field>
        <div className="flex items-end">
          <Button variant="ghost" icon={<FilterX className="h-4 w-4" />} disabled={!filtered} onClick={clear}>Clear filters</Button>
        </div>
      </div>
      {loading && <Spinner label="Loading audit log…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && (
        <>
          <p className="mb-2 text-xs text-ink-muted">{(data || []).length} entr{(data || []).length === 1 ? 'y' : 'ies'}{(data || []).length >= 500 ? ' (showing the latest 500 — narrow the filters or export CSV for more)' : ''}</p>
          <DataTable>
            <thead><tr><Th>When</Th><Th>Who</Th><Th>Action</Th><Th>Record</Th><Th>Details</Th></tr></thead>
            <tbody>
              {!(data || []).length && <tr><td colSpan={5} className="py-8 text-center text-sm text-ink-muted">No entries match these filters.</td></tr>}
              {(data || []).map((a) => {
                const d = (a.details || {}) as Record<string, unknown>;
                const changes = d.changes as Record<string, { from: number | null; to: number | null }> | undefined;
                return (
                  <tr key={a.id} className="border-t border-line">
                    <Td className="whitespace-nowrap text-xs">{fmtDateTime(a.created_at)}</Td>
                    <Td>{a.actor_name ?? 'System'}</Td>
                    <Td><span className="rounded bg-mist px-2 py-0.5 text-xs font-semibold text-ink">{label(a.action)}</span></Td>
                    <Td className="text-xs">{a.entity} #{a.entity_id}{typeof d.title === 'string' ? ` · ${d.title}` : typeof d.ref === 'string' ? ` · ${d.ref}` : typeof d.name === 'string' ? ` · ${d.name}` : ''}</Td>
                    <Td className="text-xs text-ink-muted">{changes?.price ? <span className="rounded bg-brand-amber/15 px-1.5 py-0.5 font-semibold text-amber-700 tabular">KES {fmtShort(changes.price.from)} → KES {fmtShort(changes.price.to)}</span> : detailText(d)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </>
      )}
    </>
  );
}
