import { useState, type FormEvent } from 'react';
import { Plus, Trash2, KeyRound, ShieldCheck, ShieldOff, UserCog } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { StaffProfile } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROLE_LABEL } from '../../lib/permissions';
import { post, put, del } from '../../lib/api';
import { isValidEmail } from '../../lib/format';
import { Avatar, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Spinner, StatusPill, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable } from '../../components/portal/shared';

const ROLES = ['agent', 'manager', 'accountant', 'viewer', 'admin'] as const;

export default function TeamPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<StaffProfile[]>('/staff');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'agent', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pwTarget, setPwTarget] = useState<StaffProfile | null>(null);
  const [pw, setPw] = useState('');
  const [toDelete, setToDelete] = useState<StaffProfile | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      const res = (await fn()) as { message?: string } | void;
      toast(res?.message ?? ok);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!isValidEmail(form.email)) next.email = 'Enter a valid email.';
    if (form.password.length < 8) next.password = 'At least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    await run(async () => { const r = await post<{ message: string }>('/staff', form); setAddOpen(false); setForm({ name: '', email: '', phone: '', role: 'agent', password: '' }); return r; }, 'Team member added.');
  };

  return (
    <>
      <PageHeader title="Team" description="Create agents and staff, set roles, reset passwords and disable accounts. You cannot disable your own account or the last Administrator." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>Add team member</Button>} />
      {loading && <Spinner label="Loading team…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && !(data || []).length && <EmptyState title="No team members" />}
      {!loading && !error && (data || []).length > 0 && (
        <DataTable>
          <thead><tr><Th>Member</Th><Th>Role</Th><Th>Listings</Th><Th>Clients</Th><Th>Status</Th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {(data || []).map((s) => (
              <tr key={s.id} className="border-t border-line">
                <Td><span className="flex items-center gap-2"><Avatar name={s.name} size={30} /><span><span className="block font-semibold text-ink">{s.name}{s.id === profile?.id && <span className="ml-1.5 text-xs font-normal text-ink-muted">(you)</span>}</span><span className="block text-xs text-ink-muted">{s.email}{s.phone ? ` · ${s.phone}` : ''}</span></span></span></Td>
                <Td><Select value={s.role} aria-label="Role" className="h-9 w-32 text-xs" disabled={s.id === profile?.id} onChange={(e) => run(() => put('/staff', { id: s.id, action: 'role', role: e.target.value }), 'Role updated.')}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Td>
                <Td className="tabular">{s.listings ?? 0}</Td><Td className="tabular">{s.clients ?? 0}</Td>
                <Td><StatusPill status={s.status === 'active' ? 'active' : s.status === 'invited' ? 'pending' : 'archived'} /></Td>
                <Td><div className="flex justify-end gap-1.5">
                  <Button size="sm" variant="ghost" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => { setPwTarget(s); setPw(''); }}>Password</Button>
                  {s.status === 'active' ? <Button size="sm" variant="ghost" icon={<ShieldOff className="h-3.5 w-3.5" />} onClick={() => run(() => put('/staff', { id: s.id, action: 'status', status: 'disabled' }), 'Account disabled.')}>Disable</Button> : <Button size="sm" variant="ghost" icon={<ShieldCheck className="h-3.5 w-3.5" />} onClick={() => run(() => put('/staff', { id: s.id, action: 'status', status: 'active' }), 'Account enabled.')}>Enable</Button>}
                  <Button size="sm" variant="ghost" className="text-danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setToDelete(s)} aria-label={`Delete ${s.name}`} />
                </div></Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a team member" description="The server creates the sign-in. If it cannot, the member is invited and links their account on first sign-up." footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button loading={busy} onClick={add} type="submit" form="add-staff">Add member</Button></>}>
        <form id="add-staff" onSubmit={add} className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Full name" required error={errors.name} htmlFor="sf-name"><Input id="sf-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} /></Field>
          <Field label="Email" required error={errors.email} htmlFor="sf-email"><Input id="sf-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} /></Field>
          <Field label="Phone" htmlFor="sf-phone"><Input id="sf-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07XX XXX XXX" /></Field>
          <Field label="Role" htmlFor="sf-role"><Select id="sf-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
          <Field label="Initial password" required error={errors.password} htmlFor="sf-pw" className="sm:col-span-2"><Input id="sf-pw" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} /></Field>
        </form>
      </Modal>
      <Modal open={!!pwTarget} onClose={() => setPwTarget(null)} title="Reset password" description={pwTarget ? `Set a new password for ${pwTarget.name}.` : undefined} footer={<><Button variant="secondary" onClick={() => setPwTarget(null)}>Cancel</Button><Button loading={busy} disabled={pw.length < 8} onClick={() => pwTarget && run(async () => { const r = await put('/staff', { id: pwTarget.id, action: 'password', password: pw }); setPwTarget(null); return r; }, 'Password updated.')}>Set new password</Button></>}>
        <Field label="New password" help="At least 8 characters." htmlFor="sf-newpw"><Input id="sf-newpw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      </Modal>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={() => run(() => del('/staff', { id: toDelete?.id }), 'Account deleted.')} title="Delete this account?" message={<><strong className="text-ink">{toDelete?.name}</strong> will be removed. Accounts with linked listings, clients, reservations or payments cannot be deleted — disable them instead.</>} confirmLabel="Delete account" />
      <p className="mt-4 text-xs text-ink-muted"><UserCog className="mr-1 inline h-3.5 w-3.5" />Admins see everything. Agents see only their own records. Accountants handle payments; Viewers are read-only.</p>
    </>
  );
}
