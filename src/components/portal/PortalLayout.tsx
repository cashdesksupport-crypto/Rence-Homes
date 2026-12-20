import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Bell, LayoutDashboard, Building2, ClipboardCheck, MessageSquare, Users, CalendarCheck, BookOpen, CreditCard,
  AlertTriangle, BarChart3, UserCog, Settings, ScrollText, LogOut, Menu, X, ChevronDown, Plus, Home, KeyRound,
} from 'lucide-react';
import { Logo } from '../Logo';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import type { Notification, Role } from '../../lib/types';
import { ROLE_LABEL, can } from '../../lib/permissions';
import { put } from '../../lib/api';
import { Avatar, Button, Field, Input, Modal } from '../ui';
import { fmtDateTime } from '../../lib/format';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Bell;
  roles: Role[] | 'all';
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/portal', label: 'Overview', icon: LayoutDashboard, roles: 'all', end: true },
  { to: '/portal/system', label: 'System health', icon: Activity, roles: ['dev'] },
  { to: '/portal/listings', label: 'Listings', icon: Building2, roles: ['dev', 'admin', 'manager', 'agent', 'caretaker', 'viewer'] },
  { to: '/portal/approvals', label: 'Approvals', icon: ClipboardCheck, roles: ['dev', 'admin', 'manager'] },
  { to: '/portal/enquiries', label: 'Enquiries', icon: MessageSquare, roles: ['dev', 'admin', 'manager', 'agent'] },
  { to: '/portal/clients', label: 'Clients', icon: Users, roles: ['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer'] },
  { to: '/portal/viewings', label: 'Viewings', icon: CalendarCheck, roles: ['dev', 'admin', 'manager', 'agent', 'caretaker'] },
  { to: '/portal/reservations', label: 'Reservations', icon: BookOpen, roles: ['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer'] },
  { to: '/portal/payments', label: 'Payments', icon: CreditCard, roles: ['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer'] },
  { to: '/portal/alerts', label: 'Alerts', icon: AlertTriangle, roles: ['dev', 'admin', 'manager', 'agent', 'caretaker'] },
  { to: '/portal/reports', label: 'Reports', icon: BarChart3, roles: ['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer'] },
  { to: '/portal/team', label: 'Team', icon: UserCog, roles: ['dev', 'admin'] },
  { to: '/portal/settings', label: 'Settings', icon: Settings, roles: ['dev', 'admin', 'manager'] },
  { to: '/portal/audit', label: 'Audit log', icon: ScrollText, roles: ['dev', 'admin', 'manager'] },
];

const TITLES: Record<string, string> = {
  '/portal': 'Overview',
  '/portal/system': 'System Health',
  '/portal/listings': 'Listings',
  '/portal/listings/new': 'Add listing',
  '/portal/approvals': 'Approvals',
  '/portal/enquiries': 'Enquiries',
  '/portal/clients': 'Clients',
  '/portal/viewings': 'Viewings',
  '/portal/reservations': 'Sales & Reservations',
  '/portal/payments': 'Payments',
  '/portal/alerts': 'Alerts',
  '/portal/reports': 'Reports',
  '/portal/team': 'Team',
  '/portal/settings': 'Settings',
  '/portal/audit': 'Audit log',
};

function getPageTitle(pathname: string) {
  if (TITLES[pathname]) return TITLES[pathname];
  if (/^\/portal\/listings\/\d+\/edit$/.test(pathname)) return 'Edit listing';
  if (/^\/portal\/clients\/\d+$/.test(pathname)) return 'Client profile';
  return 'Staff portal';
}

function QuickActionsMenu() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const actions = [
    ...(can(role, 'write') ? [
      { label: 'Add listing', to: '/portal/listings/new', icon: Building2 },
      { label: 'Log sale / reservation', to: '/portal/reservations?new=1', icon: BookOpen },
      { label: 'Add enquiry', to: '/portal/enquiries?new=1', icon: MessageSquare },
      { label: 'Add client', to: '/portal/clients?new=1', icon: Users },
      { label: 'Schedule viewing', to: '/portal/viewings?new=1', icon: CalendarCheck },
    ] : []),
    ...(can(role, 'recordPayments') ? [{ label: 'Record payment', to: '/portal/payments?new=1', icon: CreditCard }] : []),
    ...(can(role, 'publish') ? [{ label: 'Review approvals', to: '/portal/approvals', icon: ClipboardCheck }] : []),
    ...(role === 'caretaker' ? [
      { label: 'Update vehicle / maintenance', to: '/portal/listings', icon: Building2 },
      { label: 'Check fleet alerts', to: '/portal/alerts', icon: AlertTriangle },
    ] : []),
  ];

  if (!actions.length) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-navy px-3 text-xs font-semibold text-white transition hover:bg-navy-accent"
      >
        <Plus className="h-4 w-4" />
        <span className="hidden sm:inline">Quick action</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-float">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setOpen(false);
                navigate(a.to);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-mist"
            >
              <a.icon className="h-4 w-4 text-navy" />
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationsBell() {
  const { data, loading, reload, setData } = useFetch<Notification[]>('/notifications');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const unread = (data || []).filter((n) => !n.read).length;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const markAll = async () => {
    try {
      await put('/notifications', { all: true });
      setData((prev) => (prev || []).map((n) => ({ ...n, read: true })));
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:bg-mist hover:text-ink"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="tabular absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-line bg-white shadow-float">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-bold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-xs font-semibold text-navy hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[360px] overflow-y-auto">
            {loading && <p className="px-4 py-6 text-sm text-ink-muted">Loading…</p>}
            {!loading && !(data || []).length && <p className="px-4 py-8 text-center text-sm text-ink-muted">You have no notifications yet.</p>}
            {(data || []).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={async () => {
                  if (!n.read) {
                    await put('/notifications', { id: n.id }).catch(() => {});
                    setData((prev) => (prev || []).map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                  }
                  setOpen(false);
                  if (n.link) {
                    if (n.link.startsWith('/')) navigate(n.link);
                    else window.location.assign(n.link);
                  }
                }}
                className={`flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-mist ${n.read ? 'opacity-65' : ''}`}
              >
                <span className="min-w-0">
                  <span className={`block text-sm ${n.read ? 'text-ink-muted' : 'font-medium text-ink'}`}>{n.message}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">{fmtDateTime(n.created_at)}</span>
                </span>
              </button>
            ))}
            {!loading && <div className="p-2 text-center"><button type="button" onClick={() => reload()} className="text-xs text-ink-muted hover:text-ink">Refresh</button></div>}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { profile, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const submitPasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('Your new password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await put<{ message?: string }>('/me', {
        action: 'change-password',
        currentPassword,
        newPassword,
      });
      toast(res?.message || 'Password updated successfully.');
      setPwOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwBusy(false);
    }
  };

  if (!profile) return null;
  return (
    <>
      <div className="relative" ref={ref}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-mist">
          <Avatar name={profile.name} size={34} />
          <span className="hidden text-left sm:block">
            <span className="block text-xs font-semibold text-ink">{profile.name}</span>
            <span className="block text-[11px] text-ink-muted">{ROLE_LABEL[profile.role]}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-ink-muted" />
        </button>
        {open && (
          <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-line bg-white shadow-float">
            <div className="border-b border-line px-4 py-3">
              <p className="text-sm font-bold text-ink">{profile.name}</p>
              <p className="truncate text-xs text-ink-muted">{profile.email}</p>
              <p className="mt-1 text-[11px] font-semibold text-navy">{ROLE_LABEL[profile.role]}</p>
            </div>
            <div className="p-1">
              <NavLink to="/" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-mist">
                <Home className="h-4 w-4" /> View public website
              </NavLink>
              {profile.role === 'dev' && (
                <NavLink to="/portal/system" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-mist">
                  <Activity className="h-4 w-4" /> System health
                </NavLink>
              )}
              {(profile.role === 'dev' || profile.role === 'admin' || profile.role === 'manager') && (
                <NavLink to="/portal/settings" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-mist">
                  <Settings className="h-4 w-4" /> Company settings
                </NavLink>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPwError(null);
                  setPwOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-mist"
              >
                <KeyRound className="h-4 w-4" /> Change password
              </button>
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await signOut();
                  navigate('/portal/login');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-danger/5"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Change password"
        description={`Update the sign-in password for ${profile.email}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPwOpen(false)}>Cancel</Button>
            <Button type="submit" form="self-pw-form" loading={pwBusy}>Update password</Button>
          </>
        }
      >
        <form id="self-pw-form" onSubmit={submitPasswordChange} className="space-y-3.5">
          {pwError && (
            <div role="alert" className="rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger ring-1 ring-danger/20">
              {pwError}
            </div>
          )}
          <Field label="Current password" required htmlFor="self-cur-pw">
            <Input
              id="self-cur-pw"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </Field>
          <Field label="New password" required htmlFor="self-new-pw" help="At least 8 characters.">
            <Input
              id="self-new-pw"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </Field>
          <Field label="Confirm new password" required htmlFor="self-conf-pw">
            <Input
              id="self-conf-pw"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </Field>
        </form>
      </Modal>
    </>
  );
}

export default function PortalLayout() {
  const { profile, role } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV.filter((n) => n.roles === 'all' || n.roles.includes(role ?? 'viewer'));

  // Close the mobile menu when the route changes (adjusted during render, not in an effect).
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMenuOpen(false);
  }

  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    document.title = `${pageTitle} · Rence Homes`;
  }, [pageTitle]);

  useEffect(() => {
    if (profile?.is_sample && profile.role !== 'admin' && profile.role !== 'dev') {
      toast(`Signed in as sample ${ROLE_LABEL[profile.role].toLowerCase()} ${profile.name}. Records marked "Sample" are training data.`, 'info');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line px-4">
        <Logo size={34} to="/portal" wordmark />
        <button type="button" className="rounded-lg p-2 text-ink-muted hover:bg-mist lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Staff portal">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${isActive ? 'bg-navy font-semibold text-white' : 'text-ink-muted hover:bg-mist hover:text-ink'}`
            }
          >
            <item.icon className="h-4 w-4 shrink-0" /> {item.label}
            {item.to === '/portal/approvals' && <ApprovalsBadge />}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line px-4 py-3 text-[11px] text-ink-muted">
        {ROLE_LABEL[role ?? 'viewer']} access · Actions logged
      </div>
    </div>
  );

  return (
    <div className="portal-scope flex min-h-screen bg-mist">
      <aside className="hidden w-[252px] shrink-0 border-r border-line bg-white lg:block">{sidebar}</aside>
      {menuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[270px] bg-white shadow-float">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMenuOpen(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-muted lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-ink sm:text-lg">{pageTitle}</h1>
              <p className="hidden text-xs text-ink-muted sm:block">Rence Homes · {ROLE_LABEL[role ?? 'viewer']}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <QuickActionsMenu />
            <NotificationsBell />
            <ProfileMenu />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function ApprovalsBadge() {
  const { data } = useFetch<{ id: number }[]>('/approvals');
  const count = (data || []).length;
  if (!count) return null;
  return <span className="tabular ml-auto rounded-md bg-brand-amber px-1.5 py-0.5 text-[10px] font-bold text-ink">{count}</span>;
}
