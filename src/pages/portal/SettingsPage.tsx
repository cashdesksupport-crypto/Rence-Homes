import { useState, type FormEvent } from 'react';
import { Building2, ToggleLeft, Sparkles, Trash2, Download } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Settings } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { post, put } from '../../lib/api';
import { Button, Card, ErrorState, Field, Input, PageHeader, Spinner } from '../../components/ui';
import supabase from '../../lib/supabase';

export default function SettingsPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch<Settings>('/settings');
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner label="Loading settings…" />;
  if (error || !data) return <ErrorState message={error || 'Could not load settings.'} onRetry={reload} />;

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      await put('/settings', Object.fromEntries(fd.entries()));
      toast('Settings saved. The public website updates immediately.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (key: 'module_houses' | 'module_stays' | 'module_cars', value: boolean) => {
    setBusy(true);
    try {
      await put('/settings', { [key]: value });
      toast(value ? 'Module is now visible on the public website.' : 'Module hidden from the public website. Staff can keep working on it.');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update the module.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const samples = async (action: 'load-samples' | 'remove-samples') => {
    setBusy(true);
    try {
      const r = await post<{ message: string }>('/settings', { action });
      toast(r.message);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update sample data.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    try {
      const session = await supabase.auth.getSession();
      const res = await fetch('/api/backup', { headers: { Authorization: `Bearer ${session.data.session?.access_token ?? ''}` } });
      if (!res.ok) throw new Error('Backup failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `rence-homes-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      URL.revokeObjectURL(url);
      toast('Backup downloaded.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Backup failed.', 'error');
    }
  };

  const editable = can(role, 'manageSettings');
  const modules: { key: 'module_houses' | 'module_stays' | 'module_cars'; label: string; hint: string }[] = [
    { key: 'module_houses', label: 'Houses', hint: 'Show houses for sale and rent publicly.' },
    { key: 'module_stays', label: 'Short stays', hint: 'Show furnished stays with nightly rates publicly.' },
    { key: 'module_cars', label: 'Car hire', hint: 'Show vehicles publicly. Insurance and driver details stay private.' },
  ];

  return (
    <>
      <PageHeader title="Settings" description="Company details, which modules the public can see, sample records and backups." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-ink"><Building2 className="h-4 w-4 text-navy" /> Company details</h2>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {([
              ['company_name', 'Company name'], ['tagline', 'Tagline'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp number (digits)'], ['email', 'Public email'], ['listings_email', 'Listings / social email'], ['address', 'Address'], ['registered', 'Registered'], ['facebook', 'Facebook URL'], ['instagram', 'Instagram URL'],
            ] as const).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={`set-${key}`} className={key === 'address' || key === 'company_name' ? 'sm:col-span-2' : ''}>
                <Input id={`set-${key}`} name={key} defaultValue={String(data[key] ?? '')} disabled={!editable} />
              </Field>
            ))}
            {editable && <div className="sm:col-span-2"><Button type="submit" loading={busy}>Save company details</Button></div>}
          </form>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink"><ToggleLeft className="h-4 w-4 text-navy" /> Public modules</h2>
            <p className="mt-1 text-xs text-ink-muted">Land is always public. Hidden modules disappear from the public menu and direct links are refused.</p>
            <ul className="mt-4 space-y-3">
              {modules.map((m) => (
                <li key={m.key} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                  <span><span className="block text-sm font-semibold text-ink">{m.label}</span><span className="block text-xs text-ink-muted">{m.hint}</span></span>
                  <button type="button" role="switch" aria-checked={!!data[m.key]} aria-label={m.label} disabled={!editable || busy} onClick={() => toggle(m.key, !data[m.key])} className={`relative h-6 w-11 shrink-0 rounded-full transition ${data[m.key] ? 'bg-brand-green' : 'bg-slate-muted'} disabled:opacity-50`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${data[m.key] ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink"><Sparkles className="h-4 w-4 text-navy" /> Sample records</h2>
            <p className="mt-1 text-xs text-ink-muted">Sample house, stay and car records are marked “Sample” so they are not mistaken for real inventory.</p>
            {(role === 'admin' || role === 'dev') && <div className="mt-3 flex gap-2"><Button size="sm" variant="secondary" loading={busy} onClick={() => samples('load-samples')}>Load samples</Button><Button size="sm" variant="secondary" loading={busy} onClick={() => samples('remove-samples')} icon={<Trash2 className="h-3.5 w-3.5" />}>Remove samples</Button></div>}
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink"><Download className="h-4 w-4 text-navy" /> Backup</h2>
            <p className="mt-1 text-xs text-ink-muted">Download every table as JSON. Passwords are never included.</p>
            {(role === 'admin' || role === 'dev') ? <Button className="mt-3" loading={busy} onClick={download}>Download backup</Button> : <p className="mt-3 text-xs text-ink-muted">Only Administrators can download backups.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
