import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Maximize2, BedDouble, Bath, Users, Car as CarIcon, Gauge, Armchair, Fuel, Settings2, CalendarDays, Copy, Share2, Navigation, CheckCircle2, MessageCircle, Loader2 } from 'lucide-react';
import type { Listing, ListingType, Project } from '../../lib/types';
import { fmtKES, isValidPhone, isValidEmail, isValidDate } from '../../lib/format';
import { typeLabel, TYPE_ROUTE } from '../../lib/constants';
import { mapsLink, directionsLink, waLink, enquiryMessage } from '../../lib/links';
import { useSite } from '../../contexts/SiteContext';
import { useToast } from '../../contexts/ToastContext';
import { post } from '../../lib/api';
import { Button, Field, Input, Textarea } from '../ui';

export const fallbackImage = (type: ListingType | string | null | undefined) => {
  switch (type) {
    case 'house':
      return '/images/house-sample.jpg';
    case 'stay':
      return '/images/stay-sample.jpg';
    case 'car':
      return '/images/car-sample.jpg';
    default:
      return '/images/oltepesi.jpg';
  }
};

export const coverImage = (listing: Pick<Listing, 'photos' | 'type'>) =>
  listing.photos?.[0] || fallbackImage(listing.type);

export const priceText = (listing: Pick<Listing, 'type' | 'price' | 'show_price' | 'nightly_rate' | 'daily_rate' | 'deal'>) => {
  if (listing.type === 'stay') return listing.nightly_rate ? `${fmtKES(listing.nightly_rate)} / night` : 'Rate on request';
  if (listing.type === 'car') return listing.daily_rate ? `${fmtKES(listing.daily_rate)} / day` : 'Rate on request';
  if (listing.show_price === false || !listing.price) return 'Price on request';
  return `${fmtKES(listing.price)}${listing.type === 'house' && listing.deal === 'rent' ? ' / month' : ''}`;
};

export function Section({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, align = 'left' }: { eyebrow?: string; title: string; description?: string; align?: 'left' | 'center' }) {
  return (
    <div className={`max-w-2xl ${align === 'center' ? 'mx-auto text-center' : ''}`}>
      {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand-green">{eyebrow}</p>}
      <h2 className="text-2xl font-bold leading-tight text-ink sm:text-3xl">{title}</h2>
      {description && <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{description}</p>}
    </div>
  );
}

export function ListingCard({ listing }: { listing: Listing }) {
  const img = coverImage(listing);
  return (
    <Link
      to={`/listing/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-line transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-mist">
        <img src={img} alt={listing.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-navy shadow-sm">
          {typeLabel(listing.type)}
        </span>
        {listing.is_sample && (
          <span className="absolute right-3 top-3 rounded-full bg-brand-amber/95 px-2.5 py-1 text-[11px] font-semibold text-ink">Sample</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-navy">{listing.title}</h3>
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0" /> {listing.location}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {listing.type === 'land' && listing.plot_size && (
            <span className="flex items-center gap-1">
              <Maximize2 className="h-3.5 w-3.5" /> {listing.plot_size}
            </span>
          )}
          {listing.type === 'house' && (
            <>
              {listing.bedrooms != null && (
                <span className="flex items-center gap-1">
                  <BedDouble className="h-3.5 w-3.5" /> {listing.bedrooms} beds
                </span>
              )}
              {listing.bathrooms != null && (
                <span className="flex items-center gap-1">
                  <Bath className="h-3.5 w-3.5" /> {listing.bathrooms} baths
                </span>
              )}
              <span className="font-medium capitalize text-navy">{listing.deal ?? 'Sale'}</span>
            </>
          )}
          {listing.type === 'stay' && (
            <>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Up to {listing.max_guests ?? '—'} guests
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" /> Min {listing.min_nights ?? 1} nights
              </span>
            </>
          )}
          {listing.type === 'car' && (
            <>
              <span className="flex items-center gap-1">
                <CarIcon className="h-3.5 w-3.5" /> {listing.seats ?? '—'} seats
              </span>
              <span className="flex items-center gap-1">
                <Settings2 className="h-3.5 w-3.5" /> {listing.transmission ?? '—'}
              </span>
            </>
          )}
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="tabular text-base font-bold text-navy">{priceText(listing)}</p>
          <span className="text-xs font-semibold text-brand-green">View →</span>
        </div>
      </div>
    </Link>
  );
}

export function ProjectCard({ project, compact = false }: { project: Project; compact?: boolean }) {
  return (
    <article className="group overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-line">
      <div className="relative aspect-[16/9] overflow-hidden bg-mist">
        {project.image && <img src={project.image} alt={project.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${project.status === 'completed' ? 'bg-slate-muted text-white' : project.status === 'selling' ? 'bg-brand-green text-white' : 'bg-navy text-white'}`}>
          {project.status.replace('_', ' ')}
        </span>
      </div>
      <div className={compact ? 'p-4' : 'p-5'}>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-green">{project.area}</p>
        <h3 className="mt-1 text-lg font-bold leading-snug text-ink">{project.name}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{project.summary}</p>
        {!compact && (
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-muted">Plot size</dt>
              <dd className="mt-0.5 font-semibold text-ink">{project.plot_size ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink-muted">Price</dt>
              <dd className="mt-0.5 font-semibold text-navy">{project.price ?? 'Price on request'}</dd>
            </div>
          </dl>
        )}
      </div>
    </article>
  );
}

export function PageHero({ eyebrow, title, description, image, children }: { eyebrow?: string; title: string; description?: string; image?: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      {image && <img src={image} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="hero-overlay absolute inset-0" />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">{eyebrow}</p>}
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">{title}</h1>
          {description && <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">{description}</p>}
        </div>
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}

export function ComingSoon({ type, title, description }: { type: ListingType; title: string; description: string }) {
  const { settings } = useSite();
  return (
    <PageHero eyebrow={typeLabel(type)} title={title} image={fallbackImage(type)}>
      <div className="max-w-xl rounded-xl bg-white/95 p-6 text-ink shadow-float backdrop-blur">
        <p className="text-[15px] leading-relaxed text-ink-muted">{description}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button to="/land" variant="primary">
            Browse land instead
          </Button>
          <Button href={waLink(settings.whatsapp, `Hello Rence Homes, please notify me when ${typeLabel(type).toLowerCase()} becomes available.`)} variant="whatsapp" icon={<MessageCircle className="h-4 w-4" />}>
            Notify me on WhatsApp
          </Button>
        </div>
      </div>
    </PageHero>
  );
}

export function ListingFacts({ listing }: { listing: Listing }) {
  const items: { icon: ReactNode; label: string; value: ReactNode }[] = [];
  if (listing.type === 'land') {
    items.push({ icon: <Maximize2 className="h-4 w-4" />, label: 'Plot size', value: listing.plot_size ?? '—' });
    items.push({ icon: <CheckCircle2 className="h-4 w-4" />, label: 'Title', value: 'Available' });
    if (listing.payment_terms) items.push({ icon: <CalendarDays className="h-4 w-4" />, label: 'Payment terms', value: listing.payment_terms });
  }
  if (listing.type === 'house') {
    items.push({ icon: <span className="text-xs font-bold">Sale/Rent</span>, label: 'Deal', value: <span className="capitalize">{listing.deal ?? 'Sale'}</span> });
    if (listing.bedrooms != null) items.push({ icon: <BedDouble className="h-4 w-4" />, label: 'Bedrooms', value: listing.bedrooms });
    if (listing.bathrooms != null) items.push({ icon: <Bath className="h-4 w-4" />, label: 'Bathrooms', value: listing.bathrooms });
    items.push({ icon: <Armchair className="h-4 w-4" />, label: 'Furnishing', value: listing.furnished ? 'Furnished' : 'Unfurnished' });
  }
  if (listing.type === 'stay') {
    items.push({ icon: <CalendarDays className="h-4 w-4" />, label: 'Minimum stay', value: `${listing.min_nights ?? 1} night${(listing.min_nights ?? 1) > 1 ? 's' : ''}` });
    items.push({ icon: <Users className="h-4 w-4" />, label: 'Maximum guests', value: listing.max_guests ?? '—' });
    if (listing.bedrooms != null) items.push({ icon: <BedDouble className="h-4 w-4" />, label: 'Bedrooms', value: listing.bedrooms });
    items.push({ icon: <Armchair className="h-4 w-4" />, label: 'Furnishing', value: listing.furnishing ?? 'Furnished' });
  }
  if (listing.type === 'car') {
    items.push({ icon: <CarIcon className="h-4 w-4" />, label: 'Seats', value: listing.seats ?? '—' });
    items.push({ icon: <Settings2 className="h-4 w-4" />, label: 'Transmission', value: listing.transmission ?? '—' });
    items.push({ icon: <Fuel className="h-4 w-4" />, label: 'Fuel', value: listing.fuel ?? '—' });
    if (listing.year) items.push({ icon: <Gauge className="h-4 w-4" />, label: 'Year', value: listing.year });
  }
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg bg-mist p-3">
          <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            {item.icon} {item.label}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EnquiryForm({ listing, compact = false, defaultProject }: { listing?: Listing | null; compact?: boolean; defaultProject?: string }) {
  const { settings } = useSite();
  const { toast } = useToast();
  const dated = listing?.type === 'stay' || listing?.type === 'car';
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '', start: '', end: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Please enter your name.';
    if (!form.phone.trim()) next.phone = 'Please enter your phone number.';
    else if (!isValidPhone(form.phone)) next.phone = 'Enter a valid phone number, e.g. 07XX XXX XXX.';
    if (form.email && !isValidEmail(form.email)) next.email = 'Enter a valid email address.';
    if (dated) {
      if (!form.start) next.start = 'Choose a start date.';
      if (!form.end) next.end = 'Choose an end date.';
      if (form.start && form.end && isValidDate(form.start) && isValidDate(form.end) && form.end <= form.start) next.end = 'The end date must be after the start date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await post('/enquiries', {
        name: form.name,
        phone: form.phone,
        email: form.email,
        message: form.message || (listing ? `I am interested in "${listing.title}".` : defaultProject ? `I am asking about ${defaultProject}.` : 'General enquiry.'),
        listing_id: listing?.id ?? null,
        preferred_start: dated ? form.start : null,
        preferred_end: dated ? form.end : null,
      });
      setDone(true);
      toast('Thank you — your enquiry has been received. An agent will call you back.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'We could not send your enquiry. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    const extra = dated ? `My preferred dates: ${form.start} to ${form.end}\nName: ${form.name}\nPhone: ${form.phone}` : `Name: ${form.name}\nPhone: ${form.phone}`;
    const wa = waLink(settings.whatsapp, enquiryMessage(listing?.title ?? defaultProject ?? 'your services', listing ? `${window.location.origin}/listing/${listing.id}` : undefined, extra));
    return (
      <div className="rounded-xl border border-brand-green/30 bg-brand-green/5 p-5 text-center" role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-brand-green" />
        <h3 className="mt-3 text-base font-bold text-ink">Enquiry received</h3>
        <p className="mt-1 text-sm text-ink-muted">
          Your details are now with the team. Want a faster reply? Send the same message on WhatsApp — it opens with everything pre-filled.
        </p>
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-green px-4 text-sm font-semibold text-white hover:bg-green-deep"
        >
          <MessageCircle className="h-4 w-4" /> Send on WhatsApp too
        </a>
        <button type="button" onClick={() => setDone(false)} className="mt-3 block w-full text-xs font-medium text-ink-muted hover:text-ink">
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3.5">
      {!compact && (
        <div>
          <h3 className="text-lg font-bold text-ink">{listing ? 'Enquire about this listing' : 'Send us a message'}</h3>
          <p className="mt-0.5 text-sm text-ink-muted">We save your enquiry first, then you can continue on WhatsApp.</p>
        </div>
      )}
      <Field label="Your name" required error={errors.name} htmlFor="enq-name">
        <Input id="enq-name" value={form.name} onChange={(e) => update('name', e.target.value)} invalid={!!errors.name} autoComplete="name" placeholder="Jane Doe" />
      </Field>
      <Field label="Phone" required error={errors.phone} htmlFor="enq-phone">
        <Input id="enq-phone" type="tel" value={form.phone} onChange={(e) => update('phone', e.target.value)} invalid={!!errors.phone} autoComplete="tel" placeholder="07XX XXX XXX" />
      </Field>
      <Field label="Email (optional)" error={errors.email} htmlFor="enq-email">
        <Input id="enq-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} invalid={!!errors.email} autoComplete="email" placeholder="you@example.com" />
      </Field>
      {dated && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={listing?.type === 'stay' ? 'Check-in' : 'Pickup'} required error={errors.start} htmlFor="enq-start">
            <Input id="enq-start" type="date" value={form.start} onChange={(e) => update('start', e.target.value)} invalid={!!errors.start} />
          </Field>
          <Field label={listing?.type === 'stay' ? 'Check-out' : 'Return'} required error={errors.end} htmlFor="enq-end">
            <Input id="enq-end" type="date" value={form.end} onChange={(e) => update('end', e.target.value)} invalid={!!errors.end} />
          </Field>
        </div>
      )}
      <Field label="Message (optional)" htmlFor="enq-message">
        <Textarea id="enq-message" rows={3} value={form.message} onChange={(e) => update('message', e.target.value)} placeholder="When would you like to visit?" />
      </Field>
      <Button type="submit" full loading={submitting} icon={submitting ? undefined : undefined}>
        Send enquiry
      </Button>
      <p className="text-center text-[11px] text-ink-muted">By sending, you agree to be contacted about this enquiry.</p>
    </form>
  );
}

export function LocationPanel({ listing }: { listing: Listing }) {
  const { settings } = useSite();
  const { toast } = useToast();
  const link = mapsLink(listing.lat, listing.lng, listing.map_link);
  const dir = directionsLink(listing.lat, listing.lng);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link ?? window.location.href);
      toast('Location link copied.');
    } catch {
      toast('Could not copy the link on this device.', 'error');
    }
  };
  return (
    <div className="rounded-xl bg-white p-5 shadow-card ring-1 ring-line">
      <h3 className="text-base font-bold text-ink">Exact location</h3>
      <p className="mt-1 text-sm text-ink-muted">
        {link
          ? 'Open the pin in Google Maps, get directions, or share the link with the person you are visiting with.'
          : listing.access_note || 'The exact pin is shared by the agent at the office or at the agreed meeting point.'}
      </p>
      {listing.lat != null && listing.lng != null && (
        <p className="tabular mt-2 text-xs text-ink-muted">
          {Number(listing.lat).toFixed(4)}, {Number(listing.lng).toFixed(4)}
          <span className="ml-2 rounded bg-mist px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Approx. area</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {link && (
          <Button href={link} variant="primary" size="sm" icon={<Navigation className="h-4 w-4" />}>
            Open location
          </Button>
        )}
        {dir && (
          <Button href={dir} variant="secondary" size="sm" icon={<Navigation className="h-4 w-4" />}>
            Get directions
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={copy} icon={<Copy className="h-4 w-4" />}>
          Copy link
        </Button>
        <Button
          href={waLink(settings.whatsapp, enquiryMessage(listing.title, link ?? window.location.href))}
          variant="whatsapp"
          size="sm"
          icon={<Share2 className="h-4 w-4" />}
        >
          Share on WhatsApp
        </Button>
      </div>
    </div>
  );
}

export function AgentPanel({ listing }: { listing: Listing }) {
  const { settings } = useSite();
  if (!listing.agent_name) return null;
  return (
    <div className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-card ring-1 ring-line">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy/10 font-display text-sm font-bold text-navy">
        {listing.agent_name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Your agent</p>
        <p className="truncate font-semibold text-ink">{listing.agent_name}</p>
        {listing.agent_phone && <p className="tabular text-sm text-ink-muted">{listing.agent_phone}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        {listing.agent_phone && (
          <a href={`tel:${listing.agent_phone.replace(/\D/g, '')}`} className="inline-flex h-9 items-center justify-center rounded-lg bg-navy px-3 text-xs font-semibold text-white">
            Call
          </a>
        )}
        <a
          href={waLink(listing.agent_phone || settings.whatsapp, enquiryMessage(listing.title, window.location.href))}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-brand-green px-3 text-xs font-semibold text-white"
        >
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
        </a>
      </div>
    </div>
  );
}

export function EmptyListings({ type }: { type: ListingType }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <p className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-mist text-navy">
        <MapPin className="h-5 w-5" />
      </p>
      <h3 className="mt-3 text-base font-semibold text-ink">No {typeLabel(type).toLowerCase()} listings are live right now</h3>
      <p className="mt-1 text-sm text-ink-muted">New plots are added weekly. Send a WhatsApp message and we will tell you what is coming.</p>
      <div className="mt-5 flex justify-center gap-2">
        <Button to="/contact" variant="secondary">
          Contact us
        </Button>
        <Button to={TYPE_ROUTE.land} variant="primary">
          Browse land
        </Button>
      </div>
    </div>
  );
}

export { Loader2 };
