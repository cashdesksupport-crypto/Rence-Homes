import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronRight, ImageOff, Mail } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, ListingFacts, EnquiryForm, LocationPanel, AgentPanel, ListingCard } from '../../components/public/shared';
import { priceText, fallbackImage } from '../../components/public/listing-images';
import { StatusPill, Button } from '../../components/ui';
import { typeLabel, TYPE_ROUTE } from '../../lib/constants';
import { mailLink } from '../../lib/links';

export default function ListingDetail() {
  const { id } = useParams();
  const { settings } = useSite();
  const { data: listing, loading, error } = useFetch<Listing>(`/public/listings?id=${Number(id) || 0}`);
  const { data: similar } = useFetch<Listing[]>(listing ? `/public/listings?type=${listing.type}` : null);
  const [active, setActive] = useState(0);
  const [activeFor, setActiveFor] = useState(id);
  if (activeFor !== id) {
    setActiveFor(id);
    setActive(0);
  }

  if (loading) {
    return (
      <Section className="py-12">
        <div className="skeleton h-8 w-40" />
        <div className="skeleton mt-4 h-10 w-2/3" />
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="skeleton h-[420px] lg:col-span-2" />
          <div className="skeleton h-[420px]" />
        </div>
      </Section>
    );
  }

  if (error || !listing) {
    return (
      <PageHero eyebrow="Listing" title="This listing is not available" description="It may have been sold or reserved, or it is not published yet. Browse the listings that are live today." image={fallbackImage('land')}>
        <div className="flex flex-wrap gap-3">
          <Button to="/land" variant="primary">
            Browse land
          </Button>
          <Button to="/contact" variant="light">
            Contact us
          </Button>
        </div>
      </PageHero>
    );
  }

  const photos = listing.photos?.length ? listing.photos : [fallbackImage(listing.type)];
  const others = (similar || []).filter((l) => l.id !== listing.id).slice(0, 3);

  return (
    <>
      <Section className="py-6">
        <nav className="flex items-center gap-1.5 text-xs text-ink-muted" aria-label="Breadcrumb">
          <Link to={TYPE_ROUTE[listing.type] ?? '/'} className="hover:text-navy">
            {typeLabel(listing.type)}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="truncate font-mono text-ink">{listing.ref}</span>
        </nav>
        <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <StatusPill status={listing.status} />
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-navy">{typeLabel(listing.type)}</span>
              <span aria-hidden="true">·</span>
              <span>{listing.location}</span>
              {listing.is_sample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700">Sample record</span>
                </>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-3xl">{listing.title}</h1>
          </div>
          <p className="tabular shrink-0 font-mono text-xl font-bold text-navy sm:text-2xl">{priceText(listing)}</p>
        </div>
      </Section>

      <Section className="pb-12">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            {/* Gallery */}
            <div>
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line bg-mist">
                {photos[active] ? (
                  <img src={photos[active]} alt={`${listing.title} — photo ${active + 1}`} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-ink-muted">
                    <ImageOff className="h-8 w-8" /> Photos coming soon
                  </div>
                )}
              </div>
              {photos.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {photos.map((p, i) => (
                    <button
                      key={`${p}-${i}`}
                      type="button"
                      onClick={() => setActive(i)}
                      aria-label={`Show photo ${i + 1}`}
                      aria-current={i === active}
                      className={`h-20 w-28 shrink-0 overflow-hidden rounded-lg ring-2 transition ${i === active ? 'ring-navy' : 'ring-transparent hover:ring-line'}`}
                    >
                      <img src={p} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* About */}
            <div>
              <h2 className="text-xl font-bold text-ink">About this {typeLabel(listing.type).toLowerCase()}</h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">{listing.description || 'Ask the advisor for full details.'}</p>
            </div>

            <ListingFacts listing={listing} />

            {!!listing.features?.length && (
              <div>
                <h2 className="text-xl font-bold text-ink">Key features</h2>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {listing.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 border-b border-line pb-2 text-sm text-ink">
                      <Check className="h-4 w-4 shrink-0 text-brand-green" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <LocationPanel listing={listing} />

            {others.length > 0 && (
              <div>
                <h2 className="text-xl font-bold text-ink">Similar {typeLabel(listing.type).toLowerCase()} listings</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {others.map((l) => (
                    <ListingCard key={l.id} listing={l} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-line bg-white p-5">
              <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
                <span className="text-xs font-semibold text-ink-muted">Published price</span>
                <span className="tabular font-mono text-lg font-bold text-navy">{priceText(listing)}</span>
              </div>
              <EnquiryForm listing={listing} compact />
            </div>
            <AgentPanel listing={listing} />
            <div className="rounded-xl bg-navy p-5 text-white">
              <p className="text-xs font-semibold text-white/65">Prefer email?</p>
              <a href={mailLink(settings.email, `Enquiry: ${listing.title}`)} className="mt-1 block break-all text-sm font-semibold hover:underline">
                {settings.email}
              </a>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-white/70">
                <Mail className="h-3.5 w-3.5" /> We reply within one working day.
              </p>
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
