import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, KeyRound, ShieldCheck, ShieldOff, UserCog, Phone, Search } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Role, StaffProfile } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROLE_DESCRIPTION, ROLE_LABEL } from '../../lib/permissions';
import { post, put, del } from '../../lib/api';
import { isValidEmail, isValidPhone } from '../../lib/format';
import { Avatar, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Spinner, StatusPill, Th, Td } from '../../components/ui';
import { ConfirmDialog, DataTable } from '../../components/portal/shared';

const ALL_ROLES: Role[] = ['dev', 'admin', 'manager', 'agent', 'accountant', 'caretaker', 'viewer'];
const DEV_ASSIGNABLE_ROLES: Role[] = ['admin', 'manager', 'agent', 'accountant', 'caretaker', 'viewer'];
const ADMIN_ASSIGNABLE_ROLES: Role[] = ['agent', 'manager', 'accountant', 'caretaker', 'viewer'];

export default function TeamPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<StaffProfile[]>('/staff');
  const isDev = profile?.role === 'dev';
  const assignableRoles = isDev ? DEV_ASSIGNABLE_ROLES : ADMIN_ASSIGNABLE_ROLES;
  const [addOpen, setAddOpen] = useState(false);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [form, setForm] = useState<{ name: string; email: string; phone: string; role: Role; password: string; can_view_all_clients: boolean }>({
    name: '',
    email: '',
    phone: '',
    role: 'agent',
    password: '',
    can_view_all_clients: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pwTarget, setPwTarget] = useState<StaffProfile | null>(null);
  const [pw, setPw] = useState('');
  const [phoneTarget, setPhoneTarget] = useState<StaffProfile | null>(null);
  const [phoneVal, setPhoneVal] = useState('');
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
    if (!form.email.trim() || !isValidEmail(form.email)) next.email = 'Enter a valid email.';
    if (form.phone.trim() && !isValidPhone(form.phone)) next.phone = 'Enter a valid phone number.';
    if (form.password.length < 8) next.password = 'At least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    await run(async () => {
      const payload = {
        ...form,
        can_view_all_clients:
          form.role === 'manager'
            ? form.can_view_all_clients
            : ['dev', 'admin', 'accountant', 'viewer'].includes(form.role),
      };
      const r = await post<{ message: string }>('/staff', payload);
      setAddOpen(false);
      setForm({ name: '', email: '', phone: '', role: isDev ? 'admin' : 'agent', password: '', can_view_all_clients: isDev });
      return r;
    }, 'Team member added.');
  };

  const teamRows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || []).filter((s) => (roleFilter === 'all' || s.role === roleFilter) && (!term || `${s.name} ${s.email} ${s.secondary_email ?? ''} ${s.phone ?? ''}`.toLowerCase().includes(term)));
  }, [data, q, roleFilter]);

  return (
    <>
      <PageHeader
        title="Team"
        description={
          isDev
            ? 'Add Administrators and staff members with email and phone credentials, reset passwords and set role limits.'
            : 'Add Agents, Managers, Accountants, Caretakers and Viewers, reset passwords and manage access limits.'
        }
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setForm({
                name: '',
                email: '',
                phone: '',
                role: isDev ? 'admin' : 'agent',
                password: '',
                can_view_all_clients: isDev,
              });
              setErrors({});
              setAddOpen(true);
            }}
          >
            Add team member
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone" className="pl-9" aria-label="Search team" />
        </div>
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="sm:w-44" aria-label="Filter by role">
          <option value="all">All roles</option>
          {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </div>
      {loading && <Spinner label="Loading team…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && !teamRows.length && <EmptyState title="No team members" message={data?.length ? 'Nothing matches these filters.' : undefined} />}
      {!loading && !error && teamRows.length > 0 && (
        <DataTable>
          <thead>
            <tr>
              <Th>Member</Th>
              <Th>Role</Th>
              <Th>Scope</Th>
              <Th>Listings</Th>
              <Th>Clients</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {teamRows.map((s) => {
              const canManageRow = isDev || (s.role !== 'dev' && s.role !== 'admin');
              return (
                <tr key={s.id} className="border-t border-line">
                  <Td>
                    <span className="flex items-center gap-2">
                      <Avatar name={s.name} size={30} />
                      <span>
                        <span className="block font-semibold text-ink">
                          {s.name}
                          {s.id === profile?.id && <span className="ml-1.5 text-xs font-normal text-ink-muted">(you)</span>}
                        </span>
                        <span className="block text-xs text-ink-muted">
                          {s.email}
                          {s.phone ? ` · ${s.phone}` : ''}
                        </span>
                        {s.secondary_email && (
                          <span className="block text-[11px] text-ink-muted">Alt email: {s.secondary_email}</span>
                        )}
                      </span>
                    </span>
                  </Td>
                  <Td>
                    <Select
                      value={s.role}
                      aria-label="Role"
                      className="h-9 w-40 text-xs"
                      disabled={s.id === profile?.id || !canManageRow || s.role === 'dev'}
                      onChange={(e) => run(() => put('/staff', { id: s.id, action: 'role', role: e.target.value }), 'Role updated.')}
                    >
                      {(s.role === 'dev' ? ALL_ROLES : isDev ? DEV_ASSIGNABLE_ROLES : canManageRow ? ADMIN_ASSIGNABLE_ROLES : ALL_ROLES).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </Select>
                  </Td>
                  <Td className="text-xs text-ink-muted">
                    {s.role === 'dev' ? (
                      'System owner & maintenance'
                    ) : s.role === 'manager' ? (
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={s.can_view_all_clients}
                          disabled={!canManageRow}
                          onChange={(e) => run(() => put('/staff', { id: s.id, action: 'client-visibility', value: e.target.checked }), 'Visibility updated.')}
                          className="h-3.5 w-3.5 accent-navy"
                        />
                        <span>All clients</span>
                      </label>
                    ) : s.role === 'admin' ? (
                      'Full company access'
                    ) : s.role === 'agent' ? (
                      'Own records'
                    ) : s.role === 'accountant' ? (
                      'Finance & billing'
                    ) : s.role === 'caretaker' ? (
                      'Ops & maintenance'
                    ) : (
                      'Read-only'
                    )}
                  </Td>
                  <Td className="tabular">{s.listings ?? 0}</Td>
                  <Td className="tabular">{s.clients ?? 0}</Td>
                  <Td>
                    <StatusPill status={s.status === 'active' ? 'active' : s.status === 'invited' ? 'pending' : 'archived'} />
                  </Td>
                  <Td>
                    {canManageRow ? (
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" icon={<Phone className="h-3.5 w-3.5" />} onClick={() => { setPhoneTarget(s); setPhoneVal(s.phone ?? ''); }}>
                          Phone
                        </Button>
                        <Button size="sm" variant="ghost" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => { setPwTarget(s); setPw(''); }}>
                          Password
                        </Button>
                        {s.id !== profile?.id && (
                          s.status === 'active' ? (
                            <Button size="sm" variant="ghost" icon={<ShieldOff className="h-3.5 w-3.5" />} onClick={() => run(() => put('/staff', { id: s.id, action: 'status', status: 'disabled' }), 'Account disabled.')}>
                              Disable
                            </Button>
                          ) : (
                            <Button size="sm" variant="ghost" icon={<ShieldCheck className="h-3.5 w-3.5" />} onClick={() => run(() => put('/staff', { id: s.id, action: 'status', status: 'active' }), 'Account enabled.')}>
                              Enable
                            </Button>
                          )
                        )}
                        {s.id !== profile?.id && s.role !== 'dev' && (
                          <Button size="sm" variant="ghost" className="text-danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setToDelete(s)} aria-label={`Delete ${s.name}`} />
                        )}
                      </div>
                    ) : (
                      <p className="text-right text-xs text-ink-muted">Managed by Dev</p>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a team member"
        description="They can sign in immediately using either their email address or phone number."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={add} type="submit" form="add-staff">Add member</Button>
          </>
        }
      >
        <form id="add-staff" onSubmit={add} className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Full name" required error={errors.name} htmlFor="sf-name">
            <Input id="sf-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} />
          </Field>
          <Field label="Email" required error={errors.email} htmlFor="sf-email">
            <Input id="sf-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} />
          </Field>
          <Field label="Phone number (for sign-in)" error={errors.phone} htmlFor="sf-phone">
            <Input id="sf-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} invalid={!!errors.phone} placeholder="07XX XXX XXX or 0111XXXXXX" />
          </Field>
          <Field label="Role" htmlFor="sf-role">
            <Select
              id="sf-role"
              value={form.role}
              onChange={(e) => {
                const nextRole = e.target.value as Role;
                setForm({
                  ...form,
                  role: nextRole,
                  can_view_all_clients: nextRole === 'manager' ? true : ['dev', 'admin', 'accountant', 'viewer'].includes(nextRole),
                });
              }}
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          </Field>
          <div className="rounded-lg bg-mist px-3 py-2.5 text-xs text-ink-muted sm:col-span-2">
            <strong className="text-ink">{ROLE_LABEL[form.role]} access:</strong> {ROLE_DESCRIPTION[form.role]}
          </div>
          {form.role === 'manager' && (
            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={form.can_view_all_clients}
                onChange={(e) => setForm({ ...form, can_view_all_clients: e.target.checked })}
                className="h-4 w-4 accent-navy"
              />
              Allow this Manager to view all team clients (otherwise own clients only)
            </label>
          )}
          <Field label="Initial password" required error={errors.password} htmlFor="sf-pw" help="At least 8 characters." className="sm:col-span-2">
            <Input id="sf-pw" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} />
          </Field>
        </form>
      </Modal>
      <Modal
        open={!!phoneTarget}
        onClose={() => setPhoneTarget(null)}
        title="Update phone number"
        description={phoneTarget ? `Set the login phone number for ${phoneTarget.name}.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPhoneTarget(null)}>Cancel</Button>
            <Button
              loading={busy}
              onClick={() =>
                phoneTarget &&
                run(async () => {
                  const r = await put('/staff', { id: phoneTarget.id, action: 'phone', phone: phoneVal });
                  setPhoneTarget(null);
                  return r;
                }, 'Phone number updated.')
              }
            >
              Save phone
            </Button>
          </>
        }
      >
        <Field label="Phone number" help="Used for direct login and agent assignment contact." htmlFor="sf-editphone">
          <Input id="sf-editphone" value={phoneVal} onChange={(e) => setPhoneVal(e.target.value)} placeholder="07XX XXX XXX" />
        </Field>
      </Modal>
      <Modal
        open={!!pwTarget}
        onClose={() => setPwTarget(null)}
        title="Reset password"
        description={pwTarget ? `Set a new password for ${pwTarget.name}.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPwTarget(null)}>Cancel</Button>
            <Button
              loading={busy}
              disabled={pw.length < 8}
              onClick={() =>
                pwTarget &&
                run(async () => {
                  const r = await put('/staff', { id: pwTarget.id, action: 'password', password: pw });
                  setPwTarget(null);
                  return r;
                }, 'Password updated.')
              }
            >
              Set new password
            </Button>
          </>
        }
      >
        <Field label="New password" help="At least 8 characters." htmlFor="sf-newpw">
          <Input id="sf-newpw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
      </Modal>
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => run(() => del('/staff', { id: toDelete?.id }), 'Account deleted.')}
        title="Delete this account?"
        message={
          <>
            <strong className="text-ink">{toDelete?.name}</strong> will be removed. Accounts with linked listings, clients, reservations or payments cannot be deleted — disable them instead.
          </>
        }
        confirmLabel="Delete account"
      />
      <div className="mt-5 rounded-xl bg-white p-4 text-xs text-ink-muted ring-1 ring-line">
        <p className="mb-2 flex items-center gap-1.5 font-semibold text-ink">
          <UserCog className="h-4 w-4 text-navy" /> Role access limits (enforced on server & UI)
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_ROLES.map((r) => (
            <p key={r}>
              <strong className="text-ink">{ROLE_LABEL[r]}:</strong> {ROLE_DESCRIPTION[r]}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}
