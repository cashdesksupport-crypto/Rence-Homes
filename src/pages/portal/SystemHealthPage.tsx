import { useState, type FormEvent } from 'react';
import {
  Activity, CheckCircle2, Database, Download, HardDrive, Mail, RefreshCw, ShieldCheck, Trash2, AlertTriangle, Server, Cpu, Users,
} from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { SystemHealth } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { post } from '../../lib/api';
import supabase from '../../lib/supabase';
import { fmtDateTime } from '../../lib/format';
import { Button, Card, ErrorState, Field, Input, PageHeader, Spinner, Stat } from '../../components/ui';

function fmtUptime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function SystemHealthPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<SystemHealth>('/system-health');
  const [testRecipient, setTestRecipient] = useState(profile?.email || 'charlescanva555@gmail.com');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (loading) return <Spinner label="Checking all system components…" />;
  if (error || !data) return <ErrorState message={error || 'Could not load system health.'} onRetry={reload} />;

  const sendResendTest = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction('resend');
    try {
      const res = await post<{ message: string }>('/system-health', { action: 'test-resend', to: testRecipient });
      toast(res.message);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Resend test failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const cleanupCodes = async () => {
    setBusyAction('cleanup');
    try {
      const res = await post<{ message: string }>('/system-health', { action: 'maintenance-cleanup' });
      toast(res.message);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Maintenance cleanup failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const downloadBackup = async () => {
    setBusyAction('backup');
    try {
      const session = await supabase.auth.getSession();
      const res = await fetch('/api/backup', {
        headers: { Authorization: `Bearer ${session.data.session?.access_token ?? ''}` },
      });
      if (!res.ok) throw new Error('Backup download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rence-homes-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Full JSON backup downloaded.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Backup failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const healthyCount = data.components.filter((c) => c.status === 'healthy').length;

  return (
    <>
      <PageHeader
        title="System Health & Maintenance"
        description={`Live diagnostics across server runtime, database, security, Resend email delivery and business modules. Last checked ${fmtDateTime(data.checkedAt)}.`}
        actions={
          <>
            <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={() => reload()}>
              Refresh telemetry
            </Button>
            <Button icon={<Download className="h-4 w-4" />} loading={busyAction === 'backup'} onClick={downloadBackup}>
              Download backup
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Components online"
          value={`${healthyCount}/${data.components.length}`}
          icon={<Activity className="h-5 w-5" />}
          tone={healthyCount === data.components.length ? 'green' : 'amber'}
          hint={`${data.runtime.environment} · Port ${data.runtime.port}`}
        />
        <Stat
          label="Server uptime"
          value={fmtUptime(data.runtime.uptimeSeconds)}
          icon={<Server className="h-5 w-5" />}
          tone="navy"
          hint={`DB probe ${data.runtime.responseMs}ms · ${data.runtime.nodeVersion}`}
        />
        <Stat
          label="Memory footprint"
          value={`${data.runtime.rssMb} MB`}
          icon={<Cpu className="h-5 w-5" />}
          tone="slate"
          hint={`Heap ${data.runtime.heapUsedMb}/${data.runtime.heapTotalMb} MB`}
        />
        <Stat
          label="Resend email API"
          value={data.resend.configured ? 'Configured' : 'Needs key'}
          icon={<Mail className="h-5 w-5" />}
          tone={data.resend.configured ? 'green' : 'amber'}
          hint={data.resend.configured ? data.resend.from : 'Set RESEND_API_KEY in Secrets'}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">All system components</h2>
              <p className="text-xs text-ink-muted">Real-time health of every service powering the public website and staff portal.</p>
            </div>
          </div>
          <ul className="mt-4 divide-y divide-line">
            {data.components.map((comp) => (
              <li key={comp.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {comp.status === 'healthy' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-green" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-brand-amber" />
                    )}
                    <span className="text-sm font-semibold text-ink">{comp.name}</span>
                    <span className="text-[11px] font-medium text-ink-muted">· {comp.category}</span>
                  </div>
                  <p className="mt-0.5 pl-6 text-xs text-ink-muted">{comp.detail}</p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center self-start rounded-md px-2.5 py-1 text-[11px] font-semibold sm:self-center ${
                    comp.status === 'healthy'
                      ? 'bg-brand-green/10 text-brand-green'
                      : comp.status === 'unconfigured'
                        ? 'bg-brand-amber/15 text-amber-800'
                        : 'bg-danger/10 text-danger'
                  }`}
                >
                  {comp.status === 'healthy' ? 'Operational' : comp.status === 'unconfigured' ? 'Setup required' : 'Attention'}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-navy" />
              <h2 className="text-base font-bold text-ink">Resend email sign-in test</h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {data.resend.configured
                ? data.resend.usingOnboardingFallback
                  ? `Active sender: ${data.resend.from} (RESEND_FROM_EMAIL "${data.resend.configuredFrom}" is a free webmail address, so onboarding@resend.dev is used as sender and replies go there; verify a domain on resend.com/domains to email any address).`
                  : `Active sender: ${data.resend.from}. Verify live delivery for 6-digit email sign-in codes, password resets and team invites.`
                : 'Add RESEND_API_KEY (and optional RESEND_FROM_EMAIL) in your server Secrets / environment variables, then test delivery below.'}
            </p>
            <form onSubmit={sendResendTest} className="mt-4 space-y-3">
              <Field label="Test recipient email" htmlFor="resend-test-email">
                <Input
                  id="resend-test-email"
                  type="email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder="charlescanva555@gmail.com"
                />
              </Field>
              <Button
                type="submit"
                full
                loading={busyAction === 'resend'}
                disabled={!data.resend.configured}
                icon={<Mail className="h-4 w-4" />}
              >
                Send test email via Resend
              </Button>
            </form>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-navy" />
              <h2 className="text-base font-bold text-ink">Security & maintenance</h2>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Credential hashing</dt>
                <dd className="tabular font-semibold text-ink">
                  {data.database.hashedPasswordCount ?? 0}/{data.database.passwordCount ?? 0} scrypt-hashed
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Active auth sessions</dt>
                <dd className="tabular font-semibold text-ink">{data.database.activeSessions ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Pending email codes</dt>
                <dd className="tabular font-semibold text-ink">{data.database.pendingCodes}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Google OAuth client</dt>
                <dd className="font-semibold text-ink">{data.oauth.googleConfigured ? 'Configured' : 'Optional / Off'}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-col gap-2">
              <Button
                variant="secondary"
                size="sm"
                full
                loading={busyAction === 'cleanup'}
                onClick={cleanupCodes}
                icon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Prune expired verification codes
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-navy" />
            <h2 className="text-base font-bold text-ink">Database tables & storage</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            {data.database.storageMode} · {(data.database.dbFileBytes / 1024).toFixed(1)} KB
            {data.database.dbFileUpdatedAt ? ` · Updated ${fmtDateTime(data.database.dbFileUpdatedAt)}` : ''}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(data.database.tableCounts || {}).map(([table, count]) => (
              <div key={table} className="rounded-lg border border-line bg-mist/60 px-3 py-2">
                <p className="text-[11px] font-medium text-ink-muted">{table}</p>
                <p className="tabular font-mono text-base font-bold text-ink">{count}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink-muted">
            <HardDrive className="h-4 w-4 text-navy" />
            <span>
              Uploads directory: <strong className="text-ink">{data.uploads.fileCount} files</strong> ({(data.uploads.totalBytes / 1024).toFixed(1)} KB) ·{' '}
              {data.uploads.writable ? 'Writable' : 'Read-only'}
            </span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-navy" />
            <h2 className="text-base font-bold text-ink">Staff roles & access hierarchy</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            Dev & Maintenance adds Admins; Admins add and manage Agents, Managers, Accountants, Caretakers and Viewers.
          </p>
          <div className="table-scroll mt-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2 font-semibold">Role</th>
                  <th className="py-2 font-semibold">Active</th>
                  <th className="py-2 font-semibold">Disabled</th>
                  <th className="py-2 font-semibold">Invited</th>
                </tr>
              </thead>
              <tbody>
                {data.roleBreakdown.map((r) => (
                  <tr key={r.role} className="border-t border-line">
                    <td className="py-2 font-medium text-ink">{r.label}</td>
                    <td className="tabular py-2 font-semibold text-brand-green">{r.active}</td>
                    <td className="tabular py-2 text-ink-muted">{r.disabled}</td>
                    <td className="tabular py-2 text-ink-muted">{r.invited}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
