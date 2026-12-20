import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, Link2, Plus, UploadCloud, X, MapPin, CalendarRange } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { BlockedRange, Listing, ListingStatus, ListingType } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { can } from '../../lib/permissions';
import { fmtKES, isValidDate } from '../../lib/format';
import { LISTING_STATUSES, AGENT_STATUSES, typeLabel } from '../../lib/constants';
import { post, put } from '../../lib/api';
import { Button, Card, ErrorState, Field, Input, PageHeader, Select, Spinner, Textarea } from '../../components/ui';
import { parseIcs } from '../../lib/ics';

interface FormState {
  type: ListingType;
  title: string;
  location: string;
  description: string;
  price: string;
  show_price: boolean;
  plot_size: string;
  payment_terms: string;
  deal: string;
  furnished: string;
  bedrooms: string;
  bathrooms: string;
  nightly_rate: string;
  min_nights: string;
  max_guests: string;
  furnishing: string;
  daily_rate: string;
  make: string;
  model: string;
  year: string;
  reg_no: string;
  seats: string;
  transmission: string;
  fuel: string;
  current_mileage: string;
  next_service_mileage: string;
  next_service_date: string;
  insurer: string;
  policy_no: string;
  insurance_expiry: string;
  driver_name: string;
  driver_phone: string;
  driver_licence: string;
  driver_licence_expiry: string;
  features: string;
  lat: string;
  lng: string;
  map_link: string;
  access_note: string;
  status: ListingStatus;
  agent_id: string;
}

const empty: FormState = {
  type: 'land', title: '', location: '', description: '', price: '', show_price: true, plot_size: '', payment_terms: '', deal: 'sale', furnished: '', bedrooms: '', bathrooms: '',
  nightly_rate: '', min_nights: '1', max_guests: '', furnishing: 'Fully furnished', daily_rate: '', make: '', model: '', year: '', reg_no: '', seats: '', transmission: 'Automatic', fuel: '',
  current_mileage: '', next_service_mileage: '', next_service_date: '', insurer: '', policy_no: '', insurance_expiry: '', driver_name: '', driver_phone: '', driver_licence: '', driver_licence_expiry: '',
  features: '', lat: '', lng: '', map_link: '', access_note: '', status: 'draft', agent_id: '',
};

const fromListing = (l: Listing): FormState => ({
  type: l.type,
  title: l.title ?? '',
  location: l.location ?? '',
  description: l.description ?? '',
  price: l.price == null ? '' : String(l.price),
  show_price: l.show_price !== false,
  plot_size: l.plot_size ?? '',
  payment_terms: l.payment_terms ?? '',
  deal: l.deal ?? 'sale',
  furnished: l.furnished == null ? '' : l.furnished ? 'furnished' : 'unfurnished',
  bedrooms: l.bedrooms == null ? '' : String(l.bedrooms),
  bathrooms: l.bathrooms == null ? '' : String(l.bathrooms),
  nightly_rate: l.nightly_rate == null ? '' : String(l.nightly_rate),
  min_nights: l.min_nights == null ? '1' : String(l.min_nights),
  max_guests: l.max_guests == null ? '' : String(l.max_guests),
  furnishing: l.furnishing ?? 'Fully furnished',
  daily_rate: l.daily_rate == null ? '' : String(l.daily_rate),
  make: l.make ?? '', model: l.model ?? '', year: l.year == null ? '' : String(l.year), reg_no: l.reg_no ?? '', seats: l.seats == null ? '' : String(l.seats),
  transmission: l.transmission ?? 'Automatic', fuel: l.fuel ?? '', current_mileage: l.current_mileage == null ? '' : String(l.current_mileage),
  next_service_mileage: l.next_service_mileage == null ? '' : String(l.next_service_mileage), next_service_date: l.next_service_date ?? '',
  insurer: l.insurer ?? '', policy_no: l.policy_no ?? '', insurance_expiry: l.insurance_expiry ?? '', driver_name: l.driver_name ?? '', driver_phone: l.driver_phone ?? '',
  driver_licence: l.driver_licence ?? '', driver_licence_expiry: l.driver_licence_expiry ?? '', features: (l.features || []).join(', '),
  lat: l.lat == null ? '' : String(l.lat), lng: l.lng == null ? '' : String(l.lng), map_link: l.map_link ?? '', access_note: l.access_note ?? '',
  status: l.status, agent_id: l.agent_id == null ? '' : String(l.agent_id),
});

export default function ListingFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { role, profile } = useAuth();
  const { toast } = useToast();
  const editing = Boolean(id);
  const { data: all, loading, error } = useFetch<Listing[]>(editing ? '/listings' : null);
  const existing = useMemo(() => (all || []).find((l) => l.id === Number(id)) ?? null, [all, id]);
  const { data: staff } = useFetch<{ id: number; name: string }[]>(can(role, 'assignAgents') ? '/staff' : null);
  const [form, setForm] = useState<FormState>(empty);
  const [photos, setPhotos] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<BlockedRange[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [range, setRange] = useState({ start: '', end: '' });
  const [icsText, setIcsText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Initialise the form when the listing loads (edit) or the requested type / profile changes (new).
  // Done during render rather than in an effect, so React does not render twice.
  const requestedType = params.get('type') as ListingType | null;
  const initKey = editing ? existing : `${requestedType ?? ''}|${profile?.id ?? ''}`;
  const [prevInitKey, setPrevInitKey] = useState<typeof initKey | undefined>(undefined);
  if (prevInitKey !== initKey) {
    setPrevInitKey(initKey);
    if (editing) {
      if (existing) {
        setForm(fromListing(existing));
        setPhotos(existing.photos || []);
        setBlocked(existing.blocked_dates || []);
      }
    } else {
      const t = requestedType;
      setForm((f) => ({ ...f, type: t && ['land', 'house', 'stay', 'car'].includes(t) ? t : 'land', agent_id: profile ? String(profile.id) : '' }));
    }
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const isCaretaker = role === 'caretaker';
  const allowedStatuses = isCaretaker
    ? existing && ['published', 'maintenance'].includes(existing.status)
      ? (['published', 'maintenance'] as ListingStatus[])
      : existing
        ? ([existing.status] as ListingStatus[])
        : (['maintenance'] as ListingStatus[])
    : role === 'agent'
      ? AGENT_STATUSES
      : LISTING_STATUSES;

  const validate = () => {
    const next: Record<string, string> = {};
    if (!isCaretaker) {
      if (!form.title.trim()) next.title = 'Title is required.';
      if (!form.location.trim()) next.location = 'Location or area is required.';
      for (const [key, label] of [['price', 'Price'], ['nightly_rate', 'Nightly rate'], ['daily_rate', 'Daily rate'], ['bedrooms', 'Bedrooms'], ['bathrooms', 'Bathrooms'], ['seats', 'Seats'], ['current_mileage', 'Mileage'], ['year', 'Year']] as const) {
        if (form[key] !== '' && !Number.isFinite(Number(form[key]))) next[key] = `${label} must be a number.`;
      }
      if ((form.lat !== '') !== (form.lng !== '')) next.lng = 'Enter both latitude and longitude, or leave both empty.';
      if (form.lat !== '' && (Number(form.lat) < -90 || Number(form.lat) > 90)) next.lat = 'Latitude must be between -90 and 90.';
      if (form.lng !== '' && (Number(form.lng) < -180 || Number(form.lng) > 180)) next.lng = 'Longitude must be between -180 and 180.';
      if (form.type === 'stay' && ['pending', 'published'].includes(form.status) && !(Number(form.nightly_rate) > 0)) next.nightly_rate = 'A nightly rate is needed before submitting.';
      if (form.type === 'car' && ['pending', 'published'].includes(form.status)) {
        if (!(Number(form.daily_rate) > 0)) next.daily_rate = 'A daily rate is needed before submitting.';
        if (!form.reg_no.trim()) next.reg_no = 'Registration number is needed before submitting.';
        if (!form.insurance_expiry) next.insurance_expiry = 'Insurance expiry is needed before submitting.';
      }
    } else if (form.current_mileage !== '' && !Number.isFinite(Number(form.current_mileage))) {
      next.current_mileage = 'Mileage must be a number.';
    }
    for (const key of ['next_service_date', 'insurance_expiry', 'driver_licence_expiry'] as const) {
      if (form[key] && !isValidDate(form[key])) next[key] = 'Enter a valid date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) {
      toast('Please fix the highlighted fields.', 'error');
      return;
    }
    setBusy(true);
    try {
      if (isCaretaker && existing) {
        const opsBody: Record<string, unknown> = {
          id: existing.id,
          access_note: form.access_note,
        };
        if (['published', 'maintenance'].includes(existing.status) && ['published', 'maintenance'].includes(form.status)) {
          opsBody.status = form.status;
        }
        if (existing.type === 'car') {
          opsBody.current_mileage = form.current_mileage;
          opsBody.next_service_mileage = form.next_service_mileage;
          opsBody.next_service_date = form.next_service_date;
        }
        await put<Listing>('/listings', opsBody);
        toast('Maintenance & readiness details updated.');
        navigate('/portal/listings');
        return;
      }

      const body = {
        ...form,
        features: form.features.split(',').map((s) => s.trim()).filter(Boolean),
        photos,
        blocked_dates: blocked,
        furnished: form.furnished === '' ? null : form.furnished === 'furnished',
        agent_id: form.agent_id ? Number(form.agent_id) : undefined,
      };
      const saved = editing && existing ? await put<Listing>('/listings', { ...body, id: existing.id }) : await post<Listing>('/listings', body);
      toast(editing ? 'Listing saved.' : saved.status === 'pending' ? 'Listing submitted for approval. Admin has been notified.' : 'Listing saved as a draft.');
      navigate('/portal/listings');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the listing.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const uploadFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    let ok = 0;
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) { toast(`${file.name} is larger than 5 MB.`, 'error'); continue; }
      if (!file.type.startsWith('image/')) { toast(`${file.name} is not an image.`, 'error'); continue; }
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      try {
        const { url } = await post<{ url: string }>('/upload', { fileName: file.name, fileBase64: base64, contentType: file.type });
        setPhotos((p) => (p.length >= 12 ? p : [...p, url]));
        ok += 1;
      } catch (err) {
        toast(err instanceof Error ? err.message : `Could not upload ${file.name}.`, 'error');
      }
    }
    if (ok) toast(`${ok} photo${ok > 1 ? 's' : ''} uploaded.`);
    setUploading(false);
  };

  const importIcs = () => {
    const ranges = parseIcs(icsText);
    if (!ranges.length) { toast('No events found. Paste the full .ics text including BEGIN:VEVENT lines.', 'error'); return; }
    setBlocked((b) => [...b, ...ranges.filter((r) => !b.some((x) => x.start === r.start && x.end === r.end))]);
    setIcsText('');
    toast(`${ranges.length} blocked range${ranges.length > 1 ? 's' : ''} added.`);
  };

  if (editing && loading) return <Spinner label="Loading listing…" />;
  if (editing && error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (editing && !loading && !existing) return <ErrorState message="That listing no longer exists." onRetry={() => navigate('/portal/listings')} />;

  const mapPreview = form.lat && form.lng ? `https://www.google.com/maps?q=${form.lat},${form.lng}` : form.map_link || null;

  return (
    <>
      <PageHeader
        eyebrow={editing ? `${existing?.ref ?? 'Listing'} · ${typeLabel(form.type)}` : `New ${typeLabel(form.type).toLowerCase()} listing`}
        title={isCaretaker ? 'Update maintenance & readiness' : editing ? 'Edit listing' : `Add a ${typeLabel(form.type).toLowerCase()} listing`}
        description={
          isCaretaker
            ? 'Caretaker access: update operational status (Published or Maintenance), site access note, vehicle mileage and service schedule.'
            : role === 'agent'
              ? 'Save as Draft or submit for approval. An Administrator reviews photos, price and location before it goes public.'
              : 'Publish when the photos, price and location are ready. Returned listings go back to draft with a note for the agent.'
        }
        actions={<Button variant="secondary" to="/portal/listings" icon={<ArrowLeft className="h-4 w-4" />}>Back to listings</Button>}
      />
      {isCaretaker && (
        <div className="mb-6 rounded-xl border border-brand-amber/40 bg-brand-amber/10 px-4 py-3 text-sm text-ink">
          <strong className="font-semibold">Caretaker mode:</strong> You can update status (Published / Maintenance), access notes, mileage and next service dates. Pricing and structural details are locked.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <h2 className="mb-4 text-base font-bold text-ink">Basics</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Listing type" help={editing ? 'Type cannot be changed after saving.' : undefined} htmlFor="lf-type">
                <Select id="lf-type" value={form.type} disabled={editing} onChange={(e) => set('type', e.target.value as ListingType)}>
                  {(['land', 'house', 'stay', 'car'] as const).map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
                </Select>
              </Field>
              <Field label="Status" htmlFor="lf-status" help={isCaretaker ? 'Caretakers can switch between Published and Maintenance.' : role === 'agent' ? 'Agents can save as Draft or Pending approval.' : undefined}>
                <Select id="lf-status" value={form.status} disabled={isCaretaker && !['published', 'maintenance'].includes(existing?.status || '')} onChange={(e) => set('status', e.target.value as ListingStatus)}>
                  {allowedStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Title" required error={errors.title} htmlFor="lf-title" className="sm:col-span-2">
                <Input id="lf-title" value={form.title} disabled={isCaretaker} onChange={(e) => set('title', e.target.value)} invalid={!!errors.title} placeholder={form.type === 'car' ? 'Toyota Land Cruiser Prado TX (7 seats)' : 'Kitengela Phase 3 — Freehold 50x100 Plots'} />
              </Field>
              <Field label="Location or area" required error={errors.location} htmlFor="lf-location" className="sm:col-span-2">
                <Input id="lf-location" value={form.location} disabled={isCaretaker} onChange={(e) => set('location', e.target.value)} invalid={!!errors.location} placeholder="Kitengela, Kajiado County" />
              </Field>
              <Field label="Description" htmlFor="lf-desc" className="sm:col-span-2">
                <Textarea id="lf-desc" rows={5} value={form.description} disabled={isCaretaker} onChange={(e) => set('description', e.target.value)} placeholder="Specific, benefit-led and honest — what a buyer sees when they visit." />
              </Field>
            </div>
          </Card>

          {!isCaretaker && (
            <Card>
              <h2 className="mb-4 text-base font-bold text-ink">{typeLabel(form.type)} details</h2>
              {form.type === 'land' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Price (KES)" error={errors.price} htmlFor="lf-price">
                    <Input id="lf-price" type="number" min={0} value={form.price} onChange={(e) => set('price', e.target.value)} invalid={!!errors.price} placeholder="350000" />
                  </Field>
                  <Field label="Plot size" htmlFor="lf-plot">
                    <Input id="lf-plot" value={form.plot_size} onChange={(e) => set('plot_size', e.target.value)} placeholder="50 x 100 ft" />
                  </Field>
                  <Field label="Payment terms" htmlFor="lf-terms" className="sm:col-span-2">
                    <Input id="lf-terms" value={form.payment_terms} onChange={(e) => set('payment_terms', e.target.value)} placeholder="KES 65,000 deposit plus six monthly instalments, or KES 300,000 cash" />
                  </Field>
                  <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
                    <input type="checkbox" checked={form.show_price} onChange={(e) => set('show_price', e.target.checked)} className="h-4 w-4 rounded border-line accent-navy" />
                    Show the price publicly (untick to display “Price on request”)
                  </label>
                </div>
              )}
              {form.type === 'house' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sale or rent" htmlFor="lf-deal">
                    <Select id="lf-deal" value={form.deal} onChange={(e) => set('deal', e.target.value)}><option value="sale">For sale</option><option value="rent">For rent</option></Select>
                  </Field>
                  <Field label="Price / monthly rent (KES)" error={errors.price} htmlFor="lf-price">
                    <Input id="lf-price" type="number" min={0} value={form.price} onChange={(e) => set('price', e.target.value)} invalid={!!errors.price} placeholder={form.deal === 'rent' ? '120000' : '8500000'} />
                  </Field>
                  <Field label="Furnished" htmlFor="lf-furnished">
                    <Select id="lf-furnished" value={form.furnished} onChange={(e) => set('furnished', e.target.value)}><option value="">Not specified</option><option value="furnished">Furnished</option><option value="unfurnished">Unfurnished</option></Select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Bedrooms" error={errors.bedrooms} htmlFor="lf-beds"><Input id="lf-beds" type="number" min={0} value={form.bedrooms} onChange={(e) => set('bedrooms', e.target.value)} invalid={!!errors.bedrooms} /></Field>
                    <Field label="Bathrooms" error={errors.bathrooms} htmlFor="lf-baths"><Input id="lf-baths" type="number" min={0} value={form.bathrooms} onChange={(e) => set('bathrooms', e.target.value)} invalid={!!errors.bathrooms} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2"><input type="checkbox" checked={form.show_price} onChange={(e) => set('show_price', e.target.checked)} className="h-4 w-4 accent-navy" /> Show the price publicly</label>
                </div>
              )}
              {form.type === 'stay' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nightly rate (KES)" error={errors.nightly_rate} htmlFor="lf-nightly"><Input id="lf-nightly" type="number" min={0} value={form.nightly_rate} onChange={(e) => set('nightly_rate', e.target.value)} invalid={!!errors.nightly_rate} placeholder="6500" /></Field>
                  <Field label="Minimum nights" htmlFor="lf-min"><Input id="lf-min" type="number" min={1} value={form.min_nights} onChange={(e) => set('min_nights', e.target.value)} /></Field>
                  <Field label="Maximum guests" htmlFor="lf-guests"><Input id="lf-guests" type="number" min={1} value={form.max_guests} onChange={(e) => set('max_guests', e.target.value)} /></Field>
                  <Field label="Bedrooms" error={errors.bedrooms} htmlFor="lf-beds"><Input id="lf-beds" type="number" min={0} value={form.bedrooms} onChange={(e) => set('bedrooms', e.target.value)} invalid={!!errors.bedrooms} /></Field>
                  <Field label="Furnishing" htmlFor="lf-furn"><Select id="lf-furn" value={form.furnishing} onChange={(e) => set('furnishing', e.target.value)}><option>Fully furnished</option><option>Partly furnished</option><option>Unfurnished</option></Select></Field>
                  <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.show_price} onChange={(e) => set('show_price', e.target.checked)} className="h-4 w-4 accent-navy" /> Show the rate publicly</label>
                  <div className="sm:col-span-2">
                    <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Blocked dates</p>
                    <div className="rounded-lg border border-line p-3">
                      <div className="flex flex-wrap items-end gap-2">
                        <Input type="date" value={range.start} onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))} aria-label="Blocked from" />
                        <Input type="date" value={range.end} onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))} aria-label="Blocked to" />
                        <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => { if (isValidDate(range.start) && isValidDate(range.end) && range.end >= range.start) { setBlocked((b) => [...b, { ...range }]); setRange({ start: '', end: '' }); } else toast('Choose a valid date range.', 'error'); }}>Add</Button>
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {blocked.length === 0 && <li className="text-xs text-ink-muted">No blocked dates yet.</li>}
                        {blocked.map((r) => (
                          <li key={`${r.start}-${r.end}`} className="flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1 text-xs text-ink">
                            <CalendarRange className="h-3.5 w-3.5 text-ink-muted" /> {r.start} → {r.end}
                            <button type="button" onClick={() => setBlocked((b) => b.filter((x) => x !== r))} aria-label={`Remove ${r.start} to ${r.end}`} className="rounded-full p-0.5 hover:bg-line"><X className="h-3.5 w-3.5" /></button>
                          </li>
                        ))}
                      </ul>
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs font-semibold text-navy">Import Airbnb / Booking.com calendar (.ics)</summary>
                        <Textarea rows={4} className="mt-2" value={icsText} onChange={(e) => setIcsText(e.target.value)} placeholder="Paste the .ics text here" />
                        <Button size="sm" variant="secondary" className="mt-2" onClick={importIcs}>Import blocked dates</Button>
                      </details>
                    </div>
                  </div>
                </div>
              )}
              {form.type === 'car' && (
                <>
                  <p className="mb-3 rounded-lg bg-brand-amber/10 px-3 py-2 text-xs text-amber-700 ring-1 ring-brand-amber/30">Insurance, service and driver details stay in the staff portal. The public page shows only seats, transmission and fuel.</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Daily rate (KES)" error={errors.daily_rate} htmlFor="lf-daily"><Input id="lf-daily" type="number" min={0} value={form.daily_rate} onChange={(e) => set('daily_rate', e.target.value)} invalid={!!errors.daily_rate} placeholder="12000" /></Field>
                    <Field label="Registration number" error={errors.reg_no} htmlFor="lf-reg"><Input id="lf-reg" value={form.reg_no} onChange={(e) => set('reg_no', e.target.value)} invalid={!!errors.reg_no} placeholder="KDA 482B" /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Make" htmlFor="lf-make"><Input id="lf-make" value={form.make} onChange={(e) => set('make', e.target.value)} placeholder="Toyota" /></Field>
                      <Field label="Model" htmlFor="lf-model"><Input id="lf-model" value={form.model} onChange={(e) => set('model', e.target.value)} placeholder="Land Cruiser Prado TX" /></Field>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <Field label="Year" error={errors.year} htmlFor="lf-year"><Input id="lf-year" type="number" value={form.year} onChange={(e) => set('year', e.target.value)} invalid={!!errors.year} /></Field>
                      <Field label="Seats" error={errors.seats} htmlFor="lf-seats"><Input id="lf-seats" type="number" min={1} value={form.seats} onChange={(e) => set('seats', e.target.value)} invalid={!!errors.seats} /></Field>
                      <Field label="Fuel" htmlFor="lf-fuel"><Select id="lf-fuel" value={form.fuel} onChange={(e) => set('fuel', e.target.value)}><option value="">—</option><option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></Select></Field>
                    </div>
                    <Field label="Transmission" htmlFor="lf-trans"><Select id="lf-trans" value={form.transmission} onChange={(e) => set('transmission', e.target.value)}><option>Automatic</option><option>Manual</option></Select></Field>
                    <Field label="Current mileage (km)" error={errors.current_mileage} htmlFor="lf-mileage"><Input id="lf-mileage" type="number" min={0} value={form.current_mileage} onChange={(e) => set('current_mileage', e.target.value)} invalid={!!errors.current_mileage} /></Field>
                    <Field label="Next service mileage (km)" htmlFor="lf-nsm"><Input id="lf-nsm" type="number" min={0} value={form.next_service_mileage} onChange={(e) => set('next_service_mileage', e.target.value)} /></Field>
                    <Field label="Next service date" error={errors.next_service_date} htmlFor="lf-nsd"><Input id="lf-nsd" type="date" value={form.next_service_date} onChange={(e) => set('next_service_date', e.target.value)} invalid={!!errors.next_service_date} /></Field>
                    <Field label="Insurer" htmlFor="lf-insurer"><Input id="lf-insurer" value={form.insurer} onChange={(e) => set('insurer', e.target.value)} /></Field>
                    <Field label="Insurance policy number" htmlFor="lf-policy"><Input id="lf-policy" value={form.policy_no} onChange={(e) => set('policy_no', e.target.value)} /></Field>
                    <Field label="Insurance expiry" required error={errors.insurance_expiry} htmlFor="lf-ins-exp"><Input id="lf-ins-exp" type="date" value={form.insurance_expiry} onChange={(e) => set('insurance_expiry', e.target.value)} invalid={!!errors.insurance_expiry} /></Field>
                    <Field label="Driver name" htmlFor="lf-driver"><Input id="lf-driver" value={form.driver_name} onChange={(e) => set('driver_name', e.target.value)} /></Field>
                    <Field label="Driver phone" htmlFor="lf-driver-phone"><Input id="lf-driver-phone" value={form.driver_phone} onChange={(e) => set('driver_phone', e.target.value)} /></Field>
                    <Field label="Driver licence number" htmlFor="lf-licence"><Input id="lf-licence" value={form.driver_licence} onChange={(e) => set('driver_licence', e.target.value)} /></Field>
                    <Field label="Driver licence expiry" error={errors.driver_licence_expiry} htmlFor="lf-licence-exp"><Input id="lf-licence-exp" type="date" value={form.driver_licence_expiry} onChange={(e) => set('driver_licence_expiry', e.target.value)} invalid={!!errors.driver_licence_expiry} /></Field>
                  </div>
                </>
              )}
            </Card>
          )}

          {isCaretaker && form.type === 'car' && (
            <Card>
              <h2 className="mb-4 text-base font-bold text-ink">Vehicle mileage & service schedule</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Current mileage (km)" error={errors.current_mileage} htmlFor="lf-mileage"><Input id="lf-mileage" type="number" min={0} value={form.current_mileage} onChange={(e) => set('current_mileage', e.target.value)} invalid={!!errors.current_mileage} /></Field>
                <Field label="Next service mileage (km)" htmlFor="lf-nsm"><Input id="lf-nsm" type="number" min={0} value={form.next_service_mileage} onChange={(e) => set('next_service_mileage', e.target.value)} /></Field>
                <Field label="Next service date" error={errors.next_service_date} htmlFor="lf-nsd"><Input id="lf-nsd" type="date" value={form.next_service_date} onChange={(e) => set('next_service_date', e.target.value)} invalid={!!errors.next_service_date} /></Field>
              </div>
            </Card>
          )}

          {!isCaretaker && (
            <Card>
              <h2 className="mb-1 text-base font-bold text-ink">Photos</h2>
              <p className="mb-4 text-xs text-ink-muted">Up to 12 images, 5 MB each. Real photos only — the first image is the cover.</p>
              <input ref={fileRef} type="file" accept="image/*" multiple onChange={uploadFiles} className="hidden" />
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {photos.map((p, i) => (
                  <div key={`${p}-${i}`} className="group relative aspect-square overflow-hidden rounded-lg bg-mist">
                    <img src={p} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                    {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span>}
                    <button type="button" onClick={() => setPhotos((list) => list.filter((_, idx) => idx !== i))} aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-ink/70 p-1 text-white opacity-0 transition group-hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading || photos.length >= 12} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-muted text-xs font-semibold text-ink-muted hover:border-navy hover:text-navy disabled:opacity-50">
                  {uploading ? <UploadCloud className="h-5 w-5 animate-pulse" /> : <Camera className="h-5 w-5" />} {uploading ? 'Uploading' : 'Upload'}
                </button>
              </div>
              <div className="mt-3 flex gap-2">
                <Input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="…or paste an image URL" aria-label="Image URL" />
                <Button size="md" variant="secondary" disabled={!urlInput.trim() || photos.length >= 12} icon={<Link2 className="h-4 w-4" />} onClick={() => { if (/^https?:\/\//.test(urlInput.trim()) || urlInput.startsWith('/')) { setPhotos((p) => [...p, urlInput.trim()]); setUrlInput(''); } else toast('Enter a full https:// URL or a site path like /images/photo.jpg', 'error'); }}>Add</Button>
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-6">
          <Card>
            <h2 className="mb-4 text-base font-bold text-ink">{isCaretaker ? 'Access & directions' : 'Features & location'}</h2>
            <div className="space-y-4">
              {!isCaretaker && (
                <>
                  <Field label="Features (comma separated)" htmlFor="lf-features" help="Shown as tags on the public page.">
                    <Textarea id="lf-features" rows={3} value={form.features} onChange={(e) => set('features', e.target.value)} placeholder="Freehold title, Beacons on every plot, Near tarmac road" />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latitude" error={errors.lat} htmlFor="lf-lat"><Input id="lf-lat" inputMode="decimal" value={form.lat} onChange={(e) => set('lat', e.target.value)} invalid={!!errors.lat} placeholder="-1.4705" /></Field>
                    <Field label="Longitude" error={errors.lng} htmlFor="lf-lng"><Input id="lf-lng" inputMode="decimal" value={form.lng} onChange={(e) => set('lng', e.target.value)} invalid={!!errors.lng} placeholder="36.9595" /></Field>
                  </div>
                  <Field label="Google Maps link (optional)" htmlFor="lf-map" help="Used when there are no coordinates, or to point at a meeting place.">
                    <Input id="lf-map" value={form.map_link} onChange={(e) => set('map_link', e.target.value)} placeholder="https://www.google.com/maps?q=…" />
                  </Field>
                </>
              )}
              {mapPreview && (
                <a href={mapPreview} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline">
                  <MapPin className="h-3.5 w-3.5" /> Preview location on Google Maps
                </a>
              )}
              <Field label="Access note / meeting point" htmlFor="lf-access" help="Shown publicly when there is no map pin.">
                <Input id="lf-access" value={form.access_note} onChange={(e) => set('access_note', e.target.value)} placeholder="Meet at Tinga Town market, then follow the agent." />
              </Field>
              {can(role, 'assignAgents') && (
                <Field label="Assigned agent" htmlFor="lf-agent">
                  <Select id="lf-agent" value={form.agent_id} onChange={(e) => set('agent_id', e.target.value)}>
                    <option value="">Unassigned</option>
                    {(staff || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                </Field>
              )}
            </div>
          </Card>
          <Card>
            <h2 className="text-sm font-bold text-ink">Summary</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Type</dt><dd className="font-semibold text-ink">{typeLabel(form.type)}</dd></div>
              {!isCaretaker && (
                <div className="flex justify-between"><dt className="text-ink-muted">{form.type === 'stay' ? 'Nightly' : form.type === 'car' ? 'Daily' : 'Price'}</dt><dd className="tabular font-semibold text-navy">{(form.type === 'stay' ? form.nightly_rate : form.type === 'car' ? form.daily_rate : form.price) ? fmtKES(Number(form.type === 'stay' ? form.nightly_rate : form.type === 'car' ? form.daily_rate : form.price)) : 'On request'}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-ink-muted">Photos</dt><dd className="font-semibold text-ink">{photos.length}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Map pin</dt><dd className="font-semibold text-ink">{form.lat && form.lng ? 'Set' : 'Missing'}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Status</dt><dd className="font-semibold capitalize text-ink">{form.status}</dd></div>
            </dl>
            <div className="mt-4 flex flex-col gap-2">
              <Button full size="lg" loading={busy} onClick={submit}>{isCaretaker ? 'Save operational update' : editing ? 'Save changes' : form.status === 'pending' ? 'Submit for approval' : 'Save listing'}</Button>
              <Button full variant="secondary" to="/portal/listings">Cancel</Button>
            </div>
            {role === 'agent' && form.status === 'draft' && <p className="mt-2 text-xs text-ink-muted">Tip: use the Status field to submit for approval once photos and the price are ready.</p>}
          </Card>
        </aside>
      </div>
    </>
  );
}
