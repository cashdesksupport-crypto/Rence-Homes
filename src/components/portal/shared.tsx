import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useFetch } from '../../lib/hooks';
import { get, post, put } from '../../lib/api';
import type { Client, Listing, Payment, Reservation, Viewing } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, isValidDate, isValidPhone, nightsBetween, todayISO } from '../../lib/format';
import { Button, Field, Input, Modal, Select, Textarea } from '../ui';
import { typeLabel } from '../../lib/constants';
import { ApiError } from '../../lib/api';

/* ------------------------------ Reference data ------------------------------ */

export function useStaffOptions() {
  const { role } = useAuth();
  const { data } = useFetch<{ id: number; name: string; role: string }[]>(can(role, 'assignAgents') ? '/staff' : null);
  return data || [];
}

export function useReferenceData() {
  const clients = useFetch<Client[]>('/clients');
  const listings = useFetch<Listing[]>('/listings');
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
  const { clients, listings } = useReferenceData();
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
  const { toast } = useToast();
  const { clients, listings } = useReferenceData();
  const [form, setForm] = useState({ client_id: '', listing_id: '', status: 'reserved', start_date: '', end_date: '', total: '', payment_plan: '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      client_id: String(initial?.client_id ?? defaultClientId ?? ''),
      listing_id: String(initial?.listing_id ?? defaultListingId ?? ''),
      status: initial?.status ?? 'reserved',
      start_date: initial?.start_date ?? '',
      end_date: initial?.end_date ?? '',
      total: initial ? String(initial.total ?? '') : '',
      payment_plan: initial?.payment_plan ?? '',
      notes: initial?.notes ?? '',
    });
  }, [open, initial, defaultClientId, defaultListingId]);

  const listing = useMemo(() => (listings.data || []).find((l) => l.id === Number(form.listing_id)) ?? null, [listings.data, form.listing_id]);
  const dated = listing?.type === 'stay' || listing?.type === 'car';
  const nights = form.start_date && form.end_date && isValidDate(form.start_date) && isValidDate(form.end_date) ? nightsBetween(form.start_date, form.end_date) : 0;
  const computed = listing && dated && nights > 0 ? listingRate(listing) * nights : listing ? listingRate(listing) : 0;

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!form.client_id) next.client_id = 'Choose a client.';
    if (!form.listing_id) next.listing_id = 'Choose a listing.';
    if (dated) {
      if (!form.start_date) next.start_date = 'Start date is required.';
      if (!form.end_date) next.end_date = 'End date is required.';
      if (form.start_date && form.end_date && isValidDate(form.start_date) && isValidDate(form.end_date) && form.end_date <= form.start_date) next.end_date = 'End must be after start.';
    }
    if (form.total && Number(form.total) < 0) next.total = 'Enter a valid amount.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const body = {
        client_id: Number(form.client_id),
        listing_id: Number(form.listing_id),
        status: form.status,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        total: form.total === '' ? '' : Number(form.total),
        payment_plan: form.payment_plan,
        notes: form.notes,
      };
      const saved = initial ? await put<Reservation>('/reservations', { ...body, id: initial.id }) : await post<Reservation>('/reservations', body);
      toast(initial ? 'Reservation updated.' : 'Reservation created.');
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
  const listingOptions = (listings.data || []).filter((l) => !['sold', 'archived', 'maintenance'].includes(l.status));

  return (
    <Modal open={open} onClose={onClose} title={initial ? `Edit ${initial.ref}` : 'New reservation'} description="Dates are checked against existing bookings, blocked dates and vehicle insurance before saving." size="lg" footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} loading={busy}>{initial ? 'Save changes' : 'Create reservation'}</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Client" required error={errors.client_id} htmlFor="rf-client">
          <Select id="rf-client" value={form.client_id} onChange={(e) => set('client_id', e.target.value)} invalid={!!errors.client_id}>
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
        {listing && <div className="rounded-lg bg-mist p-3 text-xs text-ink-muted"><span className="font-semibold capitalize text-ink">{typeLabel(listing.type)}</span> · {rateLabel(listing)} <span className="tabular font-semibold text-ink">{fmtKES(listingRate(listing))}</span>{listing.type === 'stay' && <> · min {listing.min_nights ?? 1} nights</>}</div>}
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
        <Field label="Agreed total (KES)" help={dated && nights > 0 ? `Calculated: ${fmtKES(computed)} (${nights} ${listing?.type === 'stay' ? 'nights' : 'days'} × ${fmtKES(listingRate(listing))}). Leave blank to use it.` : listing ? `Listing ${rateLabel(listing).toLowerCase()}: ${fmtKES(listingRate(listing))}` : undefined} error={errors.total} htmlFor="rf-total">
          <Input id="rf-total" type="number" min={0} value={form.total} onChange={(e) => set('total', e.target.value)} invalid={!!errors.total} placeholder={dated && nights > 0 ? String(computed) : ''} />
        </Field>
        <Field label="Payment plan" htmlFor="rf-plan">
          <Input id="rf-plan" value={form.payment_plan} onChange={(e) => set('payment_plan', e.target.value)} placeholder="e.g. 65,000 deposit + 6 instalments" />
        </Field>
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
    setForm((f) => ({ ...f, reservation_id: String(defaultReservationId ?? ''), paid_date: todayISO() }));
  }, [open, defaultReservationId]);

  const reservation = reservations.find((r) => r.id === Number(form.reservation_id));
  const openReservations = reservations.filter((r) => r.status !== 'cancelled');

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
      toast('Payment recorded.');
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
    <Modal open={open} onClose={onClose} title="Record a payment" description="Payments are recorded manually — M-Pesa, bank transfer, cash, cheque or card." footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={submit} loading={busy}>Record payment</Button></>}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Reservation" required error={errors.reservation_id} htmlFor="pf-res" className="sm:col-span-2">
          <Select id="pf-res" value={form.reservation_id} onChange={(e) => set('reservation_id', e.target.value)} invalid={!!errors.reservation_id}>
            <option value="">Choose…</option>
            {openReservations.map((r) => <option key={r.id} value={r.id}>{r.ref} · {r.client_name} · {r.listing_title} · balance {fmtKES(r.balance ?? 0)}</option>)}
          </Select>
        </Field>
        {reservation && (
          <div className="rounded-lg bg-mist p-3 text-xs text-ink-muted sm:col-span-2">
            Total <span className="tabular font-semibold text-ink">{fmtKES(reservation.total)}</span> · Paid <span className="tabular font-semibold text-brand-green">{fmtKES(reservation.paid ?? 0)}</span> · Balance <span className="tabular font-semibold text-navy">{fmtKES(reservation.balance ?? 0)}</span>
            {reservation.start_date && <> · {fmtDate(reservation.start_date)} → {fmtDate(reservation.end_date)}</>}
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
        <Field label="Notes" htmlFor="pf-notes" className="sm:col-span-2">
          <Input id="pf-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
