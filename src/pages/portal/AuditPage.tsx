import { useState } from 'react';
import { useFetch } from '../../lib/hooks';
import type { AuditEntry } from '../../lib/types';
import { fmtDateTime, fmtShort } from '../../lib/format';
import { ErrorState, PageHeader, Select, Spinner, Th, Td } from '../../components/ui';
import { DataTable } from '../../components/portal/shared';

const AUDIT_ACTIONS = [
  'listing.created',
  'listing.price_changed',
  'listing.published',
  'listing.returned',
  'listing.auto_status',
  'reservation.created',
  'reservation.status_changed',
  'reservation.auto_status',
  'payment.recorded',
  'payment.confirmed',
  'payment.deleted',
  'enquiry.created',
  'enquiry.converted',
  'staff.created',
  'staff.email_code_signin',
  'staff.password_reset',
  'system.resend_test',
];

export default function AuditPage() {
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const query = `?${new URLSearchParams({ ...(entity ? { entity } : {}), ...(action ? { action } : {}) }).toString()}`;
  const { data, loading, error, reload } = useFetch<AuditEntry[]>(`/audit${query}`);
  return (
    <>
      <PageHeader title="Audit log" description="Who changed what and when — listings, prices, clients, reservations, payments and team changes." actions={<><Select value={entity} onChange={(e) => setEntity(e.target.value)} className="w-40" aria-label="Filter by record type"><option value="">All records</option>{['listings', 'clients', 'enquiries', 'viewings', 'reservations', 'payments', 'staff', 'settings', 'system'].map((e) => <option key={e} value={e}>{e}</option>)}</Select><Select value={action} onChange={(e) => setAction(e.target.value)} className="w-48" aria-label="Filter by action"><option value="">All actions</option>{AUDIT_ACTIONS.map((a) => <option key={a} value={a}>{a.replace(/[._]/g, ' ')}</option>)}</Select></>} />
      {loading && <Spinner label="Loading audit log…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && (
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
                  <Td><span className="rounded bg-mist px-2 py-0.5 text-xs font-semibold text-ink">{a.action.replace(/[._]/g, ' ')}</span></Td>
                  <Td className="text-xs">{a.entity} #{a.entity_id}{typeof d.title === 'string' ? ` · ${d.title}` : typeof d.ref === 'string' ? ` · ${d.ref}` : typeof d.name === 'string' ? ` · ${d.name}` : ''}</Td>
                  <Td className="text-xs text-ink-muted">{changes?.price ? <span className="rounded bg-brand-amber/15 px-1.5 py-0.5 font-semibold text-amber-700 tabular">KES {fmtShort(changes.price.from)} → KES {fmtShort(changes.price.to)}</span> : typeof d.status === 'string' ? `status: ${d.status}` : typeof d.method === 'string' ? `${d.method}${typeof d.amount === 'number' ? ` · KES ${d.amount.toLocaleString()}` : ''}` : '—'}</Td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </>
  );
}
