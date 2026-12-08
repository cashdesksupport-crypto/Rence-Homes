import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Printer } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import { post, put, ApiError } from '../../lib/api';
import type { Client, Enquiry, Listing, Payment, Reservation, Viewing } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, isValidDate, isValidPhone, nightsBetween, todayISO } from '../../lib/format';
import { Button, Field, Input, Modal, Select, Textarea } from '../ui';
import { typeLabel } from '../../lib/constants';

/* ------------------------------ Reference data ------------------------------ */

export function useStaffOptions() {
  const { role } = useAuth();
  const { data } = useFetch<{ id: number; name: string; role: string }[]>(can(role, 'assignAgents') ? '/staff' : null);
  return data || [];
}

export function useReferenceData(enabled = true) {
  const { role } = useAuth();
  const clients = useFetch<Client[]>(enabled && can(role, 'viewClients') ? '/clients' : null);
  const listings = useFetch<Listing[]>(enabled && can(role, 'viewListings') ? '/listings' : null);
  return { clients, listings };
}

export function listingRate(listing: Listing | null | undefined) {
  if (!listing) return 0;
  if (listing.type === 'stay') return Number(listing.nightly_rate) || 0;
  if (listing.type === 'car') return Number(listing.daily_rate) || 0;
  return Number(listing.price) || 0;
}

export function rateLabel(listing: Listing | null | undefined) {
  if (!listing) return 'Rate';
  if (listing.type === 'stay') return 'Nightly rate';
  if (listing.type === 'car') return 'Daily rate';
  return 'Price';
}

/* ------------------------------ Shared UI ------------------------------ */

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={run} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-ink-muted">{message}</div>
    </Modal>
  );
}

export function DataTable({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`table-scroll rounded-xl bg-white shadow-card ring-1 ring-line ${className}`}>
      <table className="w-full border-collapse">{children}</table>
    </div>
  );
}

export function BarChart<T extends { label: string; value: number; tone?: string }>({ data, height = 160, format = (v) => fmtKES(v, true) }: { data: T[]; height?: number; format?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }} role="img" aria-label="Bar chart">
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} className="flex flex-1 flex-col items-center justify-end gap-1.5">
            <span className="tabular text-[10px] font-semibold text-ink-muted">{d.value ? format(d.value) : ''}</span>
            <div
              className={`w-full rounded-t-md transition-all ${d.tone ?? 'bg-navy'}`}
              style={{ height: `${Math.max(3, (d.value / max) * 100)}%`, opacity: 0.85 + (i % 2) * 0.15 }}
              title={`${d.label}: ${format(d.value)}`}
            />
            <span className="text-[10px] text-ink-muted">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Client form ------------------------------ */

export function ClientForm({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved: (c: Client) => void; initial?: Client | null }) {
  const { role, profile } = useAuth();
  const { toast } = useToast();
  const staff = useStaffOptions();
  const [form, setForm] = useState({ name: '', phone: '', email: '', id_number: '', source: 'dashboard', notes: '', agent_id: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      name: initial?.name ?? '',
      phone: initial?.phone ?? '',
      email: initial?.email ?? '',
      id_number: initial?.id_number ?? '',
      source: initial?.source ?? 'dashboard',
      notes: initial?.notes ?? '',
      agent_id: initial?.agent_id ? String(initial.agent_id) : profile ? String(profile.id) : '',
    } as typeof form);
  }, [open, initial, profile]);

  const update = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (form.phone && !isValidPhone(form.phone)) next.phone = 'Enter a valid phone number.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const body = { ...form, agent_id: form.agent_id ? Number(form.agent_id) : undefined };
      const saved = initial ? await put<Client>('/clients', { ...body, id: initial.id }) : await post<Client>('/clients', body);
      toast(initial ? 'Client updated.' : 'Client added.');
      onSaved(saved);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the client.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit client' : 'Add client'}
      description="Clients are private to the agent who created them unless reassigned by a Manager."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} loading={busy}>{initial ? 'Save changes' : 'Add client'}</Button>
        </>
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name} htmlFor="cf-name" className="sm:col-span-2">
          <Input id="cf-name" value={form.name} onChange={(e) => update('name', e.target.value)} invalid={!!errors.name} />
        </Field>
        <Field label="Phone" error={errors.phone} htmlFor="cf-phone">
          <Input id="cf-phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} invalid={!!errors.phone} placeholder="07XX XXX XXX" />
        </Field>
        <Field label="Email" htmlFor="cf-email">
          <Input id="cf-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
        </Field>
        <Field label="ID number (optional)" htmlFor="cf-id">
          <Input id="cf-id" value={form.id_number} onChange={(e) => update('id_number', e.target.value)} />
        </Field>
        <Field label="Source" htmlFor="cf-source">
          <Select id="cf-source" value={form.source} onChange={(e) => update('source', e.target.value)}>
            {['dashboard', 'website', 'whatsapp', 'referral', 'walk-in', 'enquiry'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        {can(role, 'assignAgents') && (
          <Field label="Assigned agent" htmlFor="cf-agent" className="sm:col-span-2">
            <Select id="cf-agent" value={form.agent_id} onChange={(e) => update('agent_id', e.target.value)}>
              <option value="">Unassigned</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </Select>
          </Field>
        )}
        <Field label="Notes" htmlFor="cf-notes" className="sm:col-span-2">
          <Textarea id="cf-notes" rows={3} value={form.notes} onChange={(e) => update('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------ Viewing form ------------------------------ */

export function ViewingForm({ open, onClose, onSaved, initial, defaultClientId, defaultListingId }: { open: boolean; onClose: () => void; onSaved: (v: Viewing) => void; initial?: Viewing | null; defaultClientId?: number; defaultListingId?: number }) {
  const { toast } = useToast();
  const { clients, listings } = useReferenceData(open);
  const [form, setForm] = useState({ client_id: '', listing_id: '', date: todayISO(), time: '10:00', status: 'scheduled', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      client_id: String(initial?.client_id ?? defaultClientId ?? ''),
      listing_id: String(initial?.listing_id ?? defaultListingId ?? ''),
      date: initial?.date ?? todayISO(),
      time: initial?.time ?? '10:00',
      status: initial?.status ?? 'scheduled',
      notes: initial?.notes ?? '',
    });
  }, [open, initial, defaultClientId, defaultListingId]);

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.client_id) next.client_id = 'Choose a client.';
    if (!form.listing_id) next.listing_id = 'Choose a listing.';
    if (!isValidDate(form.date)) next.date = 'Choose a valid date.';
    if (!/^\d{2}:\d{2}$/.test(form.time)) next.time = 'Choose a valid time.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const body = { ...form, client_id: Number(form.client_id), listing_id: Number(form.listing_id) };
      const saved = initial ? await put<Viewing>('/viewings', { ...body, id: initial.id }) : await post<Viewing>('/viewings', body);
      toast(initial ? 'Viewing updated.' : 'Viewing scheduled.');
      onSaved(saved);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the viewing.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const clientOptions = clients.data || [];
  const listingOptions = (listings.data || []).filter((l) => !['sold', 'archived', 'maintenance'].includes(l.status));

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit viewing' : 'Schedule a viewing'} footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} loading={busy}>{initial ? 'Save' : 'Schedule viewing'}</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Client" required error={errors.client_id} htmlFor="vf-client">
          <Select id="vf-client" value={form.client_id} onChange={(e) => setForm((f) => ({ ...f, client_id: e.target.value }))} invalid={!!errors.client_id}>
            <option value="">Choose…</option>
            {clientOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Listing" required error={errors.listing_id} htmlFor="vf-listing">
          <Select id="vf-listing" value={form.listing_id} onChange={(e) => setForm((f) => ({ ...f, listing_id: e.target.value }))} invalid={!!errors.listing_id}>
            <option value="">Choose…</option>
            {listingOptions.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </Select>
        </Field>
        <Field label="Date" required error={errors.date} htmlFor="vf-date">
          <Input id="vf-date" type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} invalid={!!errors.date} />
        </Field>
        <Field label="Time" required error={errors.time} htmlFor="vf-time">
          <Input id="vf-time" type="time" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} invalid={!!errors.time} />
        </Field>
        <Field label="Status" htmlFor="vf-status">
          <Select id="vf-status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
            {['scheduled', 'confirmed', 'completed', 'cancelled', 'no show'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Notes" htmlFor="vf-notes" className="sm:col-span-2">
          <Textarea id="vf-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Meeting point, what to bring…" />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------ Reservation form ------------------------------ */

export function ReservationForm({ open, onClose, onSaved, initial, defaultClientId, defaultListingId }: { open: boolean; onClose: () => void; onSaved: (r: Reservation) => void; initial?: Reservation | null; defaultClientId?: number; defaultListingId?: number }) {
  const { role, profile } = useAuth();
  const { toast } = useToast();
  const staff = useStaffOptions();
  const { clients, listings } = useReferenceData(open);
  const [form, setForm] = useState({
    client_id: '',
    listing_id: '',
    agent_id: '',
    status: 'reserved',
    start_date: '',
    end_date: '',
    discount: '0',
    total: '',
    instalment_months: '0',
    commission_rate: '',
    deposit_amount: '',
    deposit_method: 'M-Pesa',
    deposit_reference: '',
    payment_plan: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      client_id: String(initial?.client_id ?? defaultClientId ?? ''),
      listing_id: String(initial?.listing_id ?? defaultListingId ?? ''),
      agent_id: initial?.agent_id ? String(initial.agent_id) : profile ? String(profile.id) : '',
      status: initial?.status ?? 'reserved',
      start_date: initial?.start_date ?? '',
      end_date: initial?.end_date ?? '',
      discount: initial?.discount != null ? String(initial.discount) : '0',
      total: initial ? String(initial.total ?? '') : '',
      instalment_months: initial?.instalment_months ? String(initial.instalment_months) : '0',
      commission_rate: initial?.commission_rate != null ? String(initial.commission_rate) : '',
      deposit_amount: '',
      deposit_method: 'M-Pesa',
      deposit_reference: '',
      payment_plan: initial?.payment_plan ?? '',
      notes: initial?.notes ?? '',
    });
  }, [open, initial, defaultClientId, defaultListingId, profile]);

  const listing = useMemo(() => (listings.data || []).find((l) => l.id === Number(form.listing_id)) ?? null, [listings.data, form.listing_id]);
  const dated = listing?.type === 'stay' || listing?.type === 'car';
  const nights = form.start_date && form.end_date && isValidDate(form.start_date) && isValidDate(form.end_date) ? nightsBetween(form.start_date, form.end_date) : 0;
  const effectiveUnits = dated && nights > 0 ? nights : 1;
  const effectiveCommRate = form.commission_rate !== '' ? Number(form.commission_rate) : (listing?.type === 'land' || listing?.type === 'house' ? 5 : 0);
  const existingPaid = Number(initial?.paid || 0);
  const depositPreview = !initial ? Math.max(0, Number(form.deposit_amount || 0)) : 0;

  const gross = listing ? listingRate(listing) * effectiveUnits : 0;
  const discountVal = Math.max(0, Number(form.discount || 0));
  const netSuggested = Math.max(0, gross - discountVal);
  const agreedTotal = form.total !== '' ? Math.max(0, Number(form.total || 0)) : netSuggested;
  const projectedPaid = Math.min(agreedTotal, existingPaid + depositPreview);
  const projectedBalance = Math.max(0, agreedTotal - projectedPaid);
  const monthsCount = Math.max(0, Math.round(Number(form.instalment_months || 0)));
  const monthlyInstalment = monthsCount > 0 && projectedBalance > 0 ? Math.ceil(projectedBalance / monthsCount) : 0;
  const projectedCommission = Math.round(agreedTotal * (Math.max(0, effectiveCommRate) / 100));
  const earnedCommission = Math.round(projectedPaid * (Math.max(0, effectiveCommRate) / 100));

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.client_id) next.client_id = 'Choose a client.';
    if (!form.listing_id) next.listing_id = 'Choose a listing.';
    if (dated) {
      if (!form.start_date) next.start_date = 'Start date is required.';
      if (!form.end_date) next.end_date = 'End date is required.';
      if (form.start_date && form.end_date && isValidDate(form.start_date) && isValidDate(form.end_date) && form.end_date <= form.start_date) next.end_date = 'End must be after start.';
    }
    if (form.discount && Number(form.discount) < 0) next.discount = 'Discount cannot be negative.';
    if (form.total && Number(form.total) < 0) next.total = 'Enter a valid amount.';
    if (!initial && form.deposit_amount) {
      const dep = Number(form.deposit_amount);
      if (!Number.isFinite(dep) || dep < 0) next.deposit_amount = 'Enter a valid deposit amount.';
      else if (dep > agreedTotal + 0.5) next.deposit_amount = `Deposit cannot exceed the net total (${fmtKES(agreedTotal)}).`;
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const autoPlan =
        form.payment_plan.trim() ||
        (monthsCount > 0 && monthlyInstalment > 0
          ? `${depositPreview > 0 ? `${fmtKES(depositPreview)} deposit + ` : ''}${monthsCount} monthly instalments (${fmtKES(monthlyInstalment)}/mo)`
          : '');
      const body: Record<string, unknown> = {
        client_id: Number(form.client_id),
        listing_id: Number(form.listing_id),
        ...(can(role, 'assignAgents') && form.agent_id ? { agent_id: Number(form.agent_id) } : {}),
        status: form.status,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        discount: discountVal,
        total: form.total === '' ? '' : Number(form.total),
        instalment_months: monthsCount,
        commission_rate: form.commission_rate === '' ? undefined : Number(form.commission_rate),
        payment_plan: autoPlan,
        notes: form.notes,
      };
      if (!initial && depositPreview > 0) {
        body.deposit_amount = depositPreview;
        body.deposit_method = form.deposit_method;
        body.deposit_reference = form.deposit_reference;
        body.paid_date = todayISO();
      }
      const saved = initial ? await put<Reservation>('/reservations', { ...body, id: initial.id }) : await post<Reservation>('/reservations', body);
      toast(
        !initial && depositPreview > 0
          ? `${saved.ref} created and ${fmtKES(depositPreview)} deposit logged.`
          : initial
            ? 'Reservation updated.'
            : `${saved.ref} created.`,
      );
      onSaved(saved);
      onClose();
    } catch (err) {
      const message = err instanceof ApiError || err instanceof Error ? err.message : 'Could not save the reservation.';
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const listingOptions = (listings.data || []).filter((l) => !['sold', 'archived', 'maintenance'].includes(l.status) || l.id === initial?.listing_id);

  return (
    <Modal open={open} onClose={onClose} title={initial ? `Edit ${initial.ref}` : 'Log sale / reservation'} description="Prices, discounts, deposits, monthly instalments and agent commissions calculate automatically." size="lg" footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} loading={busy}>{initial ? 'Save changes' : 'Create reservation'}</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Client" required error={errors.client_id} htmlFor="rf-client">
          <Select
            id="rf-client"
            value={form.client_id}
            onChange={(e) => {
              const cid = e.target.value;
              const pickedClient = (clients.data || []).find((c) => String(c.id) === cid);
              setForm((f) => ({
                ...f,
                client_id: cid,
                agent_id: !initial && pickedClient?.agent_id ? String(pickedClient.agent_id) : f.agent_id,
              }));
            }}
            invalid={!!errors.client_id}
          >
            <option value="">Choose…</option>
            {(clients.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Listing" required error={errors.listing_id} htmlFor="rf-listing">
          <Select id="rf-listing" value={form.listing_id} onChange={(e) => set('listing_id', e.target.value)} invalid={!!errors.listing_id}>
            <option value="">Choose…</option>
            {listingOptions.map((l) => <option key={l.id} value={l.id}>{l.title} · {typeLabel(l.type)}</option>)}
          </Select>
        </Field>
        <Field label="Status" htmlFor="rf-status">
          <Select id="rf-status" value={form.status} onChange={(e) => set('status', e.target.value)}>
            {['reserved', 'active', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        {can(role, 'assignAgents') && (
          <Field label="Assigned agent" htmlFor="rf-agent">
            <Select id="rf-agent" value={form.agent_id} onChange={(e) => set('agent_id', e.target.value)}>
              <option value="">Default from client / listing</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </Select>
          </Field>
        )}
        {listing && <div className={`rounded-lg bg-mist p-3 text-xs text-ink-muted ${can(role, 'assignAgents') ? 'sm:col-span-2' : ''}`}><span className="font-semibold capitalize text-ink">{typeLabel(listing.type)}</span> · {rateLabel(listing)} <span className="tabular font-semibold text-ink">{fmtKES(listingRate(listing))}</span>{listing.type === 'stay' && <> · min {listing.min_nights ?? 1} nights</>}</div>}
        {dated && (
          <>
            <Field label={listing?.type === 'stay' ? 'Check-in' : 'Pickup date'} required error={errors.start_date} htmlFor="rf-start">
              <Input id="rf-start" type="date" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} invalid={!!errors.start_date} />
            </Field>
            <Field label={listing?.type === 'stay' ? 'Check-out' : 'Return date'} required error={errors.end_date} htmlFor="rf-end">
              <Input id="rf-end" type="date" value={form.end_date} onChange={(e) => set('end_date', e.target.value)} invalid={!!errors.end_date} />
            </Field>
          </>
        )}
        <Field label="Discount (KES)" error={errors.discount} htmlFor="rf-discount">
          <Input id="rf-discount" type="number" min={0} value={form.discount} onChange={(e) => set('discount', e.target.value)} invalid={!!errors.discount} />
        </Field>
        <Field label="Net agreed total (KES)" help={`Auto formula: ${fmtKES(gross)}${discountVal > 0 ? ` − ${fmtKES(discountVal)}` : ''} = ${fmtKES(netSuggested)}. Leave blank to use auto total.`} error={errors.total} htmlFor="rf-total">
          <Input id="rf-total" type="number" min={0} value={form.total} onChange={(e) => set('total', e.target.value)} invalid={!!errors.total} placeholder={String(netSuggested)} />
        </Field>
        <Field label="Instalment plan (months)" htmlFor="rf-months">
          <Select id="rf-months" value={form.instalment_months} onChange={(e) => set('instalment_months', e.target.value)}>
            <option value="0">One-off / Cash payment</option>
            <option value="3">3 monthly instalments</option>
            <option value="6">6 monthly instalments</option>
            <option value="9">9 monthly instalments</option>
            <option value="12">12 monthly instalments</option>
            <option value="18">18 monthly instalments</option>
            <option value="24">24 monthly instalments</option>
          </Select>
        </Field>
        <Field label="Agent commission (%)" help={listing ? `Default: ${listing.type === 'land' || listing.type === 'house' ? '5%' : '0%'} for ${typeLabel(listing.type)}` : undefined} htmlFor="rf-comm">
          <Input id="rf-comm" type="number" min={0} max={50} step={0.5} value={form.commission_rate} onChange={(e) => set('commission_rate', e.target.value)} placeholder={String(effectiveCommRate)} />
        </Field>
        {!initial && (
          <>
            <Field label="Initial deposit / payment (KES)" help="Optional — logging a deposit immediately records the payment and updates revenue." error={errors.deposit_amount} htmlFor="rf-deposit">
              <div className="space-y-1.5">
                <Input id="rf-deposit" type="number" min={0} value={form.deposit_amount} onChange={(e) => set('deposit_amount', e.target.value)} invalid={!!errors.deposit_amount} placeholder="0" />
                {agreedTotal > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => set('deposit_amount', String(Math.round(agreedTotal * 0.3)))} className="rounded bg-mist px-2 py-0.5 text-[11px] font-semibold text-navy hover:bg-navy/10">30% ({fmtKES(Math.round(agreedTotal * 0.3))})</button>
                    <button type="button" onClick={() => set('deposit_amount', String(Math.round(agreedTotal * 0.5)))} className="rounded bg-mist px-2 py-0.5 text-[11px] font-semibold text-navy hover:bg-navy/10">50%</button>
                    <button type="button" onClick={() => set('deposit_amount', String(agreedTotal))} className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100">100% Full</button>
                  </div>
                )}
              </div>
            </Field>
            <Field label="Deposit method & reference" htmlFor="rf-depmethod">
              <div className="grid grid-cols-2 gap-2">
                <Select id="rf-depmethod" value={form.deposit_method} onChange={(e) => set('deposit_method', e.target.value)}>
                  {['M-Pesa', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'].map((m) => <option key={m} value={m}>{m}</option>)}
                </Select>
                <Input value={form.deposit_reference} onChange={(e) => set('deposit_reference', e.target.value)} placeholder="M-Pesa / receipt ref" aria-label="Deposit reference" />
              </div>
            </Field>
          </>
        )}
        <Field label="Payment plan summary" htmlFor="rf-plan" className="sm:col-span-2">
          <Input id="rf-plan" value={form.payment_plan} onChange={(e) => set('payment_plan', e.target.value)} placeholder={monthsCount > 0 && monthlyInstalment > 0 ? `${monthsCount} monthly instalments (${fmtKES(monthlyInstalment)}/mo)` : 'e.g. 30% deposit + 6 instalments'} />
        </Field>
        {listing && (
          <div className="rounded-xl border border-navy/15 bg-navy/5 p-3.5 text-xs sm:col-span-2">
            <p className="font-semibold uppercase tracking-wide text-navy">Automatic calculation summary</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <div><span className="block text-ink-muted">Gross {dated ? `(${effectiveUnits} ${listing.type === 'car' ? 'days' : 'nights'})` : 'price'}</span><span className="tabular font-bold text-ink">{fmtKES(gross)}</span></div>
              <div><span className="block text-ink-muted">Net agreed total</span><span className="tabular font-bold text-navy">{fmtKES(agreedTotal)}</span></div>
              <div><span className="block text-ink-muted">{initial ? 'Paid' : 'Deposit now'} / Balance</span><span className="tabular font-bold text-brand-green">{fmtKES(projectedPaid)}</span> <span className="text-ink-muted">/</span> <span className="tabular font-bold text-ink">{fmtKES(projectedBalance)}</span></div>
              <div><span className="block text-ink-muted">{monthsCount > 0 && monthlyInstalment > 0 ? `${monthsCount}× Monthly` : `Commission (${effectiveCommRate}%)`}</span><span className="tabular font-bold text-ink">{monthsCount > 0 && monthlyInstalment > 0 ? `${fmtKES(monthlyInstalment)}/mo` : fmtKES(projectedCommission)}</span></div>
            </div>
            {effectiveCommRate > 0 && (
              <p className="mt-2 border-t border-navy/10 pt-2 text-[11px] text-ink-muted">
                Agent commission ({effectiveCommRate}%): <strong className="tabular text-ink">{fmtKES(projectedCommission)}</strong> total · <strong className="tabular text-brand-green">{fmtKES(earnedCommission)}</strong> earned on payment · Net to Rence Homes: <strong className="tabular text-ink">{fmtKES(Math.max(0, projectedPaid - earnedCommission))}</strong>
              </p>
            )}
          </div>
        )}
        <Field label="Notes" htmlFor="rf-notes" className="sm:col-span-2">
          <Textarea id="rf-notes" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------ Payment form ------------------------------ */

export function PaymentForm({ open, onClose, onSaved, reservations, defaultReservationId }: { open: boolean; onClose: () => void; onSaved: (p: Payment) => void; reservations: Reservation[]; defaultReservationId?: number }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ reservation_id: '', amount: '', method: 'M-Pesa', purpose: 'deposit', status: 'received', paid_date: todayISO(), reference: '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm((f) => ({ ...f, reservation_id: String(defaultReservationId ?? ''), amount: '', paid_date: todayISO(), reference: '', notes: '' }));
  }, [open, defaultReservationId]);

  const reservation = reservations.find((r) => r.id === Number(form.reservation_id));
  const openReservations = reservations.filter((r) => r.status !== 'cancelled');
  const enteredAmount = Math.max(0, Number(form.amount || 0));
  const currentPaid = Number(reservation?.paid ?? 0);
  const currentTotal = Number(reservation?.total ?? 0);
  const currentBalance = Number(reservation?.balance ?? 0);
  const previewPaid = form.status === 'received' ? Math.min(currentTotal, currentPaid + enteredAmount) : currentPaid;
  const previewBalance = Math.max(0, currentTotal - previewPaid);
  const previewPct = currentTotal > 0 ? Math.min(100, Math.round((previewPaid / currentTotal) * 100)) : 0;
  const willComplete = Boolean(reservation && form.status === 'received' && enteredAmount > 0 && previewBalance <= 0.5);

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.reservation_id) next.reservation_id = 'Choose a reservation.';
    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) next.amount = 'Enter an amount greater than zero.';
    if (reservation && form.status === 'received' && amount > Number(reservation.balance ?? 0) + 0.5) {
      next.amount = `This exceeds the balance of ${fmtKES(reservation.balance ?? 0)} on ${reservation.ref}.`;
    }
    if (!isValidDate(form.paid_date)) next.paid_date = 'Choose a valid date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const saved = await post<Payment>('/payments', { ...form, reservation_id: Number(form.reservation_id), amount });
      toast(willComplete ? `Payment recorded — ${reservation?.ref} is now 100% paid and completed.` : 'Payment recorded and balances updated.');
      onSaved(saved);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not record the payment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Modal open={open} onClose={onClose} title="Record a payment" description="Recording a payment automatically recalculates the reservation balance, progress, commission, and property status." footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} loading={busy}>Record payment</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Reservation" required error={errors.reservation_id} htmlFor="pf-res" className="sm:col-span-2">
          <Select id="pf-res" value={form.reservation_id} onChange={(e) => set('reservation_id', e.target.value)} invalid={!!errors.reservation_id}>
            <option value="">Choose…</option>
            {openReservations.map((r) => <option key={r.id} value={r.id}>{r.ref} · {r.client_name} · {r.listing_title} · balance {fmtKES(r.balance ?? 0)}</option>)}
          </Select>
        </Field>
        {reservation && (
          <div className="rounded-lg bg-mist p-3 text-xs text-ink-muted sm:col-span-2">
            <div>
              Total <span className="tabular font-semibold text-ink">{fmtKES(reservation.total)}</span> · Paid <span className="tabular font-semibold text-brand-green">{fmtKES(reservation.paid ?? 0)}</span> · Balance <span className="tabular font-semibold text-navy">{fmtKES(reservation.balance ?? 0)}</span>
              {reservation.start_date && <> · {fmtDate(reservation.start_date)} → {fmtDate(reservation.end_date)}</>}
            </div>
            {currentBalance > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reservation.monthly_instalment && reservation.monthly_instalment > 0 && reservation.monthly_instalment <= currentBalance && (
                  <button type="button" onClick={() => { set('amount', String(reservation.monthly_instalment)); set('purpose', 'balance'); }} className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-navy ring-1 ring-line hover:ring-navy">
                    1 instalment ({fmtKES(reservation.monthly_instalment)})
                  </button>
                )}
                <button type="button" onClick={() => { set('amount', String(Math.min(currentBalance, Math.round(currentBalance * 0.5)))); set('purpose', 'deposit'); }} className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-navy ring-1 ring-line hover:ring-navy">
                  50% balance
                </button>
                <button type="button" onClick={() => { set('amount', String(currentBalance)); set('purpose', currentPaid === 0 ? 'full payment' : 'balance'); }} className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100">
                  Full balance ({fmtKES(currentBalance)})
                </button>
              </div>
            )}
          </div>
        )}
        <Field label="Amount (KES)" required error={errors.amount} htmlFor="pf-amount">
          <Input id="pf-amount" type="number" min={1} value={form.amount} onChange={(e) => set('amount', e.target.value)} invalid={!!errors.amount} placeholder={reservation ? String(reservation.balance ?? '') : ''} />
        </Field>
        <Field label="Method" htmlFor="pf-method">
          <Select id="pf-method" value={form.method} onChange={(e) => set('method', e.target.value)}>
            {['M-Pesa', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'].map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </Field>
        <Field label="Purpose" htmlFor="pf-purpose">
          <Select id="pf-purpose" value={form.purpose} onChange={(e) => set('purpose', e.target.value)}>
            {['deposit', 'balance', 'full payment', 'other'].map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </Field>
        <Field label="Status" htmlFor="pf-status">
          <Select id="pf-status" value={form.status} onChange={(e) => set('status', e.target.value)}>
            <option value="received">Received</option>
            <option value="pending">Pending (awaiting confirmation)</option>
          </Select>
        </Field>
        <Field label="Date paid" required error={errors.paid_date} htmlFor="pf-date">
          <Input id="pf-date" type="date" value={form.paid_date} onChange={(e) => set('paid_date', e.target.value)} invalid={!!errors.paid_date} />
        </Field>
        <Field label="Reference (M-Pesa code, cheque no.)" htmlFor="pf-ref">
          <Input id="pf-ref" value={form.reference} onChange={(e) => set('reference', e.target.value)} />
        </Field>
        {reservation && enteredAmount > 0 && (
          <div className="rounded-lg border border-brand-green/20 bg-brand-green/5 p-3 text-xs sm:col-span-2">
            <div className="flex items-center justify-between font-semibold text-ink">
              <span>After this payment ({previewPct}% paid)</span>
              <span className="tabular text-navy">New balance: {fmtKES(previewBalance)}</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white">
              <div className="h-2 rounded-full bg-brand-green transition-all" style={{ width: `${previewPct}%` }} />
            </div>
            {willComplete && (
              <p className="mt-1.5 font-semibold text-brand-green">
                Completes 100% of {reservation.ref} — reservation will automatically mark Completed{reservation.listing_type === 'land' || reservation.listing_type === 'house' ? ' & listing Sold' : ''}.
              </p>
            )}
          </div>
        )}
        <Field label="Notes" htmlFor="pf-notes" className="sm:col-span-2">
          <Input id="pf-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------ Enquiry form ------------------------------ */

export function EnquiryForm({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved: () => void; initial?: Enquiry | null }) {
  return (
    <EnquiryFormInner
      key={`${open}-${initial?.id ?? 'new'}`}
      open={open}
      onClose={onClose}
      onSaved={onSaved}
      initial={initial}
    />
  );
}

function EnquiryFormInner({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved: () => void; initial?: Enquiry | null }) {
  const { role, profile } = useAuth();
  const { toast } = useToast();
  const staff = useStaffOptions();
  const { listings } = useReferenceData(open && !initial);
  const [form, setForm] = useState(() => ({
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    listing_id: initial?.listing_id ? String(initial.listing_id) : '',
    preferred_start: initial?.preferred_start ?? '',
    preferred_end: initial?.preferred_end ?? '',
    status: initial?.status ?? 'new',
    agent_id: initial?.agent_id ? String(initial.agent_id) : profile ? String(profile.id) : '',
    message: initial?.message ?? '',
    notes: initial?.notes ?? '',
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!initial) {
      if (!form.name.trim()) next.name = 'Name is required.';
      if (!form.phone.trim() || !isValidPhone(form.phone)) next.phone = 'Enter a valid phone number.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      if (initial) {
        await put('/enquiries', {
          id: initial.id,
          status: form.status,
          notes: form.notes,
          ...(can(role, 'assignAgents') && form.agent_id ? { agent_id: Number(form.agent_id) } : {}),
        });
        toast('Enquiry updated.');
      } else {
        await post('/enquiries', {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          listing_id: form.listing_id ? Number(form.listing_id) : null,
          preferred_start: form.preferred_start || null,
          preferred_end: form.preferred_end || null,
          agent_id: can(role, 'assignAgents') && form.agent_id ? Number(form.agent_id) : undefined,
          message: form.message.trim() || null,
          notes: form.notes.trim() || null,
        });
        toast('Enquiry added.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the enquiry.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const listingOptions = (listings.data || []).filter((l) => !['sold', 'archived'].includes(l.status));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Update enquiry — ${initial.name}` : 'Add enquiry'}
      description={initial ? 'Update follow-up status, internal notes, or assignment.' : 'Log a phone call, WhatsApp, or walk-in enquiry.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} loading={busy}>{initial ? 'Save changes' : 'Add enquiry'}</Button>
        </>
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        {!initial && (
          <>
            <Field label="Client / Lead name" required error={errors.name} htmlFor="ef-name">
              <Input id="ef-name" value={form.name} onChange={(e) => set('name', e.target.value)} invalid={!!errors.name} />
            </Field>
            <Field label="Phone number" required error={errors.phone} htmlFor="ef-phone">
              <Input id="ef-phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} invalid={!!errors.phone} placeholder="07XX XXX XXX" />
            </Field>
            <Field label="Email (optional)" htmlFor="ef-email">
              <Input id="ef-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </Field>
            <Field label="Listing (optional)" htmlFor="ef-listing">
              <Select id="ef-listing" value={form.listing_id} onChange={(e) => set('listing_id', e.target.value)}>
                <option value="">General enquiry</option>
                {listingOptions.map((l) => <option key={l.id} value={l.id}>{l.title} · {typeLabel(l.type)}</option>)}
              </Select>
            </Field>
            <Field label="Preferred start date" htmlFor="ef-start">
              <Input id="ef-start" type="date" value={form.preferred_start} onChange={(e) => set('preferred_start', e.target.value)} />
            </Field>
            <Field label="Preferred end date" htmlFor="ef-end">
              <Input id="ef-end" type="date" value={form.preferred_end} onChange={(e) => set('preferred_end', e.target.value)} />
            </Field>
          </>
        )}
        {initial && (
          <Field label="Status" htmlFor="ef-status" className={can(role, 'assignAgents') ? '' : 'sm:col-span-2'}>
            <Select id="ef-status" value={form.status} onChange={(e) => set('status', e.target.value)}>
              {['new', 'contacted', 'viewing scheduled', 'negotiating', 'won', 'lost'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
        )}
        {can(role, 'assignAgents') && (
          <Field label="Assigned agent" htmlFor="ef-agent" className={!initial ? 'sm:col-span-2' : ''}>
            <Select id="ef-agent" value={form.agent_id} onChange={(e) => set('agent_id', e.target.value)}>
              <option value="">Unassigned</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </Select>
          </Field>
        )}
        {!initial && (
          <Field label="Client message / requirements" htmlFor="ef-msg" className="sm:col-span-2">
            <Textarea id="ef-msg" rows={2} value={form.message} onChange={(e) => set('message', e.target.value)} placeholder="Plot size, budget, preferred dates…" />
          </Field>
        )}
        <Field label="Internal follow-up notes" htmlFor="ef-notes" className="sm:col-span-2">
          <Textarea id="ef-notes" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Call summary, next follow-up date, site visit notes…" />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------ Printable Deal Statement & Payment Receipt ------------------------------ */

export function DealStatementModal({ open, onClose, reservation }: { open: boolean; onClose: () => void; reservation: Reservation | null }) {
  if (!reservation) return null;
  const pct = reservation.collection_pct ?? (reservation.total > 0 ? Math.min(100, Math.round((Number(reservation.paid || 0) / Number(reservation.total || 1)) * 100)) : 0);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Deal Statement · ${reservation.ref}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print / Save PDF</Button>
        </>
      }
    >
      <div className="print-sheet space-y-4 rounded-xl border border-line bg-white p-5 text-sm text-ink">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <p className="font-display text-lg font-extrabold text-navy">RENCE HOMES LIMITED</p>
            <p className="text-xs text-ink-muted">Official Client Sale & Reservation Statement</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-ink">{reservation.ref}</p>
            <p className="text-xs capitalize text-ink-muted">Status: {reservation.status}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Client</p>
            <p className="font-semibold text-ink">{reservation.client_name ?? '—'}</p>
            {reservation.client_phone && <p className="tabular text-xs text-ink-muted">{reservation.client_phone}</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Listing & Agent</p>
            <p className="font-semibold text-ink">{reservation.listing_title ?? '—'}</p>
            <p className="text-xs capitalize text-ink-muted">{reservation.listing_type ?? ''}{reservation.agent_name ? ` · Agent: ${reservation.agent_name}` : ''}</p>
          </div>
        </div>
        <div className="rounded-lg bg-mist p-4">
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="flex justify-between"><span className="text-ink-muted">Gross value:</span><span className="tabular font-semibold">{fmtKES(reservation.subtotal ?? reservation.total)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Discount:</span><span className="tabular font-semibold">{fmtKES(reservation.discount ?? 0)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Net agreed total:</span><span className="tabular font-bold text-ink">{fmtKES(reservation.total)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Total paid ({pct}%):</span><span className="tabular font-bold text-brand-green">{fmtKES(reservation.paid ?? 0)}</span></div>
            <div className="flex justify-between sm:col-span-2 border-t border-line pt-2 text-sm"><span className="font-semibold text-ink">Outstanding balance:</span><span className="tabular font-extrabold text-navy">{fmtKES(reservation.balance ?? 0)}</span></div>
          </div>
        </div>
        {(reservation.payment_plan || reservation.monthly_instalment) && (
          <p className="text-xs text-ink-muted">
            <strong className="text-ink">Payment plan:</strong> {reservation.payment_plan || `${reservation.instalment_months} monthly instalments of ${fmtKES(reservation.monthly_instalment ?? 0)}/mo`}
          </p>
        )}
        {reservation.notes && <p className="text-xs text-ink-muted"><strong className="text-ink">Notes:</strong> {reservation.notes}</p>}
        <p className="border-t border-line pt-3 text-[11px] text-ink-muted">Generated on {fmtDate(todayISO())} · Rence Homes Limited · Real Estate Redefined.</p>
      </div>
    </Modal>
  );
}

export function PaymentReceiptModal({ open, onClose, payment }: { open: boolean; onClose: () => void; payment: Payment | null }) {
  if (!payment) return null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Payment Receipt · ${payment.reservation_ref ?? `#${payment.id}`}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print / Save PDF</Button>
        </>
      }
    >
      <div className="print-sheet space-y-4 rounded-xl border border-line bg-white p-5 text-sm text-ink">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <p className="font-display text-lg font-extrabold text-navy">RENCE HOMES LIMITED</p>
            <p className="text-xs text-ink-muted">Official Payment Receipt</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-xs font-bold text-ink">RCP-{String(payment.id).padStart(5, '0')}</p>
            <p className="text-xs text-ink-muted">{fmtDate(payment.paid_date)}</p>
          </div>
        </div>
        <div className="rounded-lg bg-brand-green/5 p-4 text-center ring-1 ring-brand-green/20">
          <p className="text-xs uppercase tracking-wide text-ink-muted">Amount {payment.status === 'received' ? 'Received' : 'Pending Confirmation'}</p>
          <p className="tabular mt-1 font-display text-2xl font-extrabold text-brand-green">{fmtKES(payment.amount)}</p>
        </div>
        <div className="grid gap-2 text-xs sm:grid-cols-2">
          <div><span className="block text-ink-muted">Received from</span><strong className="text-ink">{payment.client_name ?? '—'}</strong></div>
          <div><span className="block text-ink-muted">Reservation / Property</span><strong className="text-ink">{payment.reservation_ref ?? '—'} · {payment.listing_title ?? '—'}</strong></div>
          <div><span className="block text-ink-muted">Payment method</span><strong className="text-ink">{payment.method}</strong></div>
          <div><span className="block text-ink-muted">Reference</span><strong className="font-mono text-ink">{payment.reference || '—'}</strong></div>
          <div><span className="block text-ink-muted">Purpose</span><strong className="capitalize text-ink">{payment.purpose ?? 'payment'}</strong></div>
          <div><span className="block text-ink-muted">Recorded by</span><strong className="text-ink">{payment.recorded_by_name ?? 'Staff'}</strong></div>
        </div>
        {payment.notes && <p className="text-xs text-ink-muted"><strong className="text-ink">Notes:</strong> {payment.notes}</p>}
        <p className="border-t border-line pt-3 text-[11px] text-ink-muted">Printed on {fmtDate(todayISO())} · Thank you for choosing Rence Homes Limited.</p>
      </div>
    </Modal>
  );
}
