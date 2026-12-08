import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Pencil, Users, Search } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Client } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtDate } from '../../lib/format';
import { del } from '../../lib/api';
import { Avatar, Button, EmptyState, ErrorState, Input, PageHeader, Spinner, Th, Td } from '../../components/ui';
import { ClientForm, ConfirmDialog, DataTable } from '../../components/portal/shared';

export default function ClientsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error, reload } = useFetch<Client[]>('/clients');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [toDelete, setToDelete] = useState<Client | null>(null);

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
    return (data || []).filter((c) => !term || `${c.name} ${c.phone ?? ''} ${c.email ?? ''}`.toLowerCase().includes(term));
  }, [data, q]);

  const remove = async () => {
    if (!toDelete) return;
    try {
      await del('/clients', { id: toDelete.id });
      toast('Client deleted.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the client.', 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Clients"
        description={role === 'agent' ? 'Clients are private to you. Other agents cannot see these records.' : role === 'manager' ? 'Clients across the team. Reassign clients to agents when needed.' : 'Every buyer, tenant, guest and hirer in one place.'}
        actions={can(role, 'write') ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditing(null); setFormOpen(true); }}>Add client</Button> : undefined}
      />
      <div className="mb-4 sm:w-72">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or email" className="pl-9" aria-label="Search clients" />
        </div>
      </div>

      {loading && <Spinner label="Loading clients…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && rows.length === 0 && <EmptyState icon={<Users className="h-6 w-6" />} title={data?.length ? 'No clients match that search' : 'No clients yet'} message="Convert an enquiry or add a client to start tracking viewings, reservations and payments." action={can(role, 'write') ? <Button onClick={() => setFormOpen(true)}>Add client</Button> : undefined} />}
      {!loading && !error && rows.length > 0 && (
        <DataTable>
          <thead>
            <tr>
              <Th>Client</Th>
              <Th className="hidden md:table-cell">Contact</Th>
              <Th className="hidden lg:table-cell">Source</Th>
              <Th className="hidden md:table-cell">Agent</Th>
              <Th className="hidden lg:table-cell">Added</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-line hover:bg-mist/40">
                <Td>
                  <Link to={`/portal/clients/${c.id}`} className="flex items-center gap-3">
                    <Avatar name={c.name} size={34} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{c.name}</span>
                      {c.is_sample && <span className="text-[11px] font-semibold text-amber-700">Sample</span>}
                    </span>
                  </Link>
                </Td>
                <Td className="hidden text-xs text-ink-muted md:table-cell"><span className="tabular block">{c.phone}</span>{c.email && <span className="block truncate">{c.email}</span>}</Td>
                <Td className="hidden text-xs capitalize text-ink-muted lg:table-cell">{c.source ?? '—'}</Td>
                <Td className="hidden md:table-cell">{c.agent_name ?? '—'}</Td>
                <Td className="hidden text-xs text-ink-muted lg:table-cell">{fmtDate(c.created_at?.slice(0, 10))}</Td>
                <Td>
                  <div className="flex justify-end gap-1.5">
                    <Button size="sm" variant="secondary" to={`/portal/clients/${c.id}`}>Open</Button>
                    {can(role, 'write') && <Button size="sm" variant="ghost" onClick={() => { setEditing(c); setFormOpen(true); }} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>}
                    {can(role, 'write') && <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToDelete(c)} icon={<Trash2 className="h-3.5 w-3.5" />} aria-label={`Delete ${c.name}`} />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <ClientForm open={modalOpen} onClose={closeModal} onSaved={() => reload()} initial={wantsNew ? null : editing} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this client?" message={<>“{toDelete?.name}” will be removed. The server refuses if viewings, reservations or converted enquiries are still linked.</>} confirmLabel="Delete client" />
    </>
  );
}
