import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, KeyRound, ShieldCheck, ShieldOff, UserCog, Search, Pencil } from 'lucide-react';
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
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<StaffProfile[]>('/staff');
  const isDev = profile?.role === 'dev';
  const assignableRoles = isDev ? DEV_ASSIGNABLE_ROLES : ADMIN_ASSIGNABLE_ROLES;
  const [addOpen, setAddOpen] = useState(false);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [form, setForm] = useState<{
    name: string;
    email: string;
    secondary_email: string;
    phone: string;
    role: Role;
    password: string;
    can_view_all_clients: boolean;
  }>({
    name: '',
    email: '',
    secondary_email: '',
    phone: '',
    role: 'agent',
    password: '',
    can_view_all_clients: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [editTarget, setEditTarget] = useState<StaffProfile | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    email: string;
    secondary_email: string;
    phone: string;
    role: Role;
    can_view_all_clients: boolean;
    password: string;
  }>({
    name: '',
    email: '',
    secondary_email: '',
    phone: '',
    role: 'agent',
    can_view_all_clients: false,
    password: '',
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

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

  const openEdit = (member: StaffProfile) => {
    setEditTarget(member);
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      secondary_email: member.secondary_email || '',
      phone: member.phone || '',
      role: member.role,
      can_view_all_clients: Boolean(member.can_view_all_clients),
      password: '',
    });
    setEditErrors({});
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!form.email.trim() || !isValidEmail(form.email)) next.email = 'Enter a valid email.';
    if (form.secondary_email.trim() && !isValidEmail(form.secondary_email)) {
      next.secondary_email = 'Enter a valid alternate email.';
    }
    if (form.secondary_email.trim() && form.secondary_email.trim().toLowerCase() === form.email.trim().toLowerCase()) {
      next.secondary_email = 'Alternate email must differ from primary email.';
    }
    if (form.phone.trim() && !isValidPhone(form.phone)) next.phone = 'Enter a valid phone number.';
    if (form.password && form.password.length < 8) next.password = 'At least 8 characters, or leave empty to invite.';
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
      setForm({
        name: '',
        email: '',
        secondary_email: '',
        phone: '',
        role: isDev ? 'admin' : 'agent',
        password: '',
        can_view_all_clients: isDev,
      });
      return r;
    }, 'Team member added.');
  };

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const next: Record<string, string> = {};
    if (!editForm.name.trim()) next.name = 'Name is required.';
    if (!editForm.email.trim() || !isValidEmail(editForm.email)) next.email = 'Enter a valid email.';
    if (editForm.secondary_email.trim() && !isValidEmail(editForm.secondary_email)) {
      next.secondary_email = 'Enter a valid alternate email.';
    }
    if (
      editForm.secondary_email.trim() &&
      editForm.secondary_email.trim().toLowerCase() === editForm.email.trim().toLowerCase()
    ) {
      next.secondary_email = 'Alternate email must differ from primary email.';
    }
    if (editForm.phone.trim() && !isValidPhone(editForm.phone)) next.phone = 'Enter a valid phone number.';
    if (editForm.password && editForm.password.length < 8) next.password = 'At least 8 characters, or leave blank.';
    setEditErrors(next);
    if (Object.keys(next).length) return;

    const editingSelf = editTarget.id === profile?.id;
    await run(async () => {
      const payload: Record<string, unknown> = {
        id: editTarget.id,
        action: 'update',
        name: editForm.name,
        email: editForm.email,
        secondary_email: editForm.secondary_email,
        phone: editForm.phone,
        ...(editForm.password ? { password: editForm.password } : {}),
      };
      if (!editingSelf && editTarget.role !== 'dev') {
        payload.role = editForm.role;
      }
      if (isDev || !editingSelf) {
        payload.can_view_all_clients =
          editForm.role === 'manager'
            ? editForm.can_view_all_clients
            : ['dev', 'admin', 'accountant', 'viewer'].includes(editForm.role);
      }
      const r = await put<{ message: string }>('/staff', payload);
      setEditTarget(null);
      if (editingSelf) await refreshProfile();
      return r;
    }, 'Team member updated.');
  };

  const teamRows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data || []).filter(
      (s) =>
        (roleFilter === 'all' || s.role === roleFilter) &&
        (!term || `${s.name} ${s.email} ${s.secondary_email ?? ''} ${s.phone ?? ''}`.toLowerCase().includes(term)),
    );
  }, [data, q, roleFilter]);

  return (
    <>
      <PageHeader
        title="Team"
        description={
          isDev
            ? 'Add or edit Administrators and staff members with email, alternate email and phone credentials, reset passwords and set role limits.'
            : 'Add or edit Agents, Managers, Accountants, Caretakers and Viewers, reset passwords and manage access limits.'
        }
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setForm({
                name: '',
                email: '',
                secondary_email: '',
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
              const isSelf = s.id === profile?.id;
              const canManageRow = isDev || (s.role !== 'dev' && s.role !== 'admin') || isSelf;
              return (
                <tr key={s.id} className="border-t border-line">
                  <Td>
                    <span className="flex items-center gap-2">
                      <Avatar name={s.name} size={30} />
                      <span>
                        <span className="block font-semibold text-ink">
                          {s.name}
                          {isSelf && <span className="ml-1.5 text-xs font-normal text-ink-muted">(you)</span>}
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
                      disabled={isSelf || !canManageRow || s.role === 'dev'}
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
                        <Button size="sm" variant="ghost" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(s)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => { setPwTarget(s); setPw(''); }}>
                          Password
                        </Button>
                        {!isSelf && (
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
                        {!isSelf && s.role !== 'dev' && (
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
        description="They can sign in immediately with email, alternate email, or phone number — or via Email code."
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
          <Field label="Primary email" required error={errors.email} htmlFor="sf-email">
            <Input id="sf-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} />
          </Field>
          <Field label="Alternate email (Resend & sign-in)" error={errors.secondary_email} htmlFor="sf-email2">
            <Input id="sf-email2" type="email" value={form.secondary_email} onChange={(e) => setForm({ ...form, secondary_email: e.target.value })} invalid={!!errors.secondary_email} placeholder="optional@gmail.com" />
          </Field>
          <Field label="Phone number (for sign-in)" error={errors.phone} htmlFor="sf-phone">
            <Input id="sf-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} invalid={!!errors.phone} placeholder="+254 700 288825 or 0700288825" />
          </Field>
          <Field label="Role" htmlFor="sf-role" className="sm:col-span-2">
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
          <Field
            label="Initial password (optional)"
            error={errors.password}
            htmlFor="sf-pw"
            help="At least 8 characters. Leave blank to invite them without a password (they can use Email code or Create account)."
            className="sm:col-span-2"
          >
            <Input id="sf-pw" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} />
          </Field>
        </form>
      </Modal>
      <Modal
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        title="Edit team member"
        description={editTarget ? `Update profile and sign-in details for ${editTarget.name}.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button loading={busy} type="submit" form="edit-staff">Save changes</Button>
          </>
        }
      >
        <form id="edit-staff" onSubmit={saveEdit} className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Full name" required error={editErrors.name} htmlFor="ef-name">
            <Input id="ef-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} invalid={!!editErrors.name} />
          </Field>
          <Field label="Primary email" required error={editErrors.email} htmlFor="ef-email">
            <Input id="ef-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} invalid={!!editErrors.email} />
          </Field>
          <Field label="Alternate email (Resend & sign-in)" error={editErrors.secondary_email} htmlFor="ef-email2">
            <Input id="ef-email2" type="email" value={editForm.secondary_email} onChange={(e) => setEditForm({ ...editForm, secondary_email: e.target.value })} invalid={!!editErrors.secondary_email} placeholder="optional@gmail.com" />
          </Field>
          <Field label="Phone number (for sign-in)" error={editErrors.phone} htmlFor="ef-phone">
            <Input id="ef-phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} invalid={!!editErrors.phone} placeholder="+254 700 288825 or 0700288825" />
          </Field>
          {editTarget && editTarget.id !== profile?.id && editTarget.role !== 'dev' && (
            <Field label="Role" htmlFor="ef-role" className="sm:col-span-2">
              <Select
                id="ef-role"
                value={editForm.role}
                onChange={(e) => {
                  const nextRole = e.target.value as Role;
                  setEditForm({
                    ...editForm,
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
          )}
          {editForm.role === 'manager' && editTarget?.id !== profile?.id && (
            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={editForm.can_view_all_clients}
                onChange={(e) => setEditForm({ ...editForm, can_view_all_clients: e.target.checked })}
                className="h-4 w-4 accent-navy"
              />
              Allow this Manager to view all team clients
            </label>
          )}
          <Field
            label="New password (optional)"
            error={editErrors.password}
            htmlFor="ef-pw"
            help="Leave blank to keep their existing password."
            className="sm:col-span-2"
          >
            <Input id="ef-pw" type="password" value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} invalid={!!editErrors.password} />
          </Field>
        </form>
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
