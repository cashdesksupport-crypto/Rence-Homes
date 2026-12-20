import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, ListingType } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, ListingCard, EmptyListings, ComingSoon } from '../../components/public/shared';
import { fallbackImage } from '../../components/public/listing-images';
import { Input, Select } from '../../components/ui';
import { typeLabel } from '../../lib/constants';

const SIBLING_CATEGORIES: { type: ListingType; to: string; label: string }[] = [
  { type: 'land', to: '/land', label: 'Land for sale' },
  { type: 'house', to: '/houses', label: 'Houses' },
  { type: 'stay', to: '/short-stays', label: 'Short stays' },
  { type: 'car', to: '/car-hire', label: 'Car hire' },
];

const COPY: Record<Exclude<ListingType, 'land'>, { title: string; description: string; spec: string }> = {
  house: {
    title: 'Houses for sale and rent',
    description: 'Family residences and apartments across Nairobi and Kajiado, with bedrooms, bathrooms and furnishing stated clearly.',
    spec: 'Residential sales & lettings · Accompanied viewings',
  },
  stay: {
    title: 'Furnished short stays',
    description: 'Turnkey furnished suites with transparent nightly rates, minimum stays and direct reservation requests.',
    spec: 'Daily & extended stays · Instant availability check',
  },
  car: {
    title: 'Car hire with a driver',
    description: 'Well-maintained, insured SUVs and crossovers with published daily rates. Driver details are shared upon confirmation.',
    spec: 'Insured 4×4 fleet · Airport & upcountry transfers',
  },
};

export default function ModulePage({ type }: { type: ListingType }) {
  const { settings } = useSite();
  const enabled = type === 'house' ? settings.module_houses : type === 'stay' ? settings.module_stays : settings.module_cars;
  const { data: listings, loading, error, reload } = useFetch<Listing[]>(enabled ? `/public/listings?type=${type}` : null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const copy = COPY[type as Exclude<ListingType, 'land'>];

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (listings || []).filter((l) => {
      const matchesTerm = !term || `${l.title} ${l.location}`.toLowerCase().includes(term);
      let matchesFilter = true;
      if (filter === 'sale') matchesFilter = l.deal === 'sale';
      if (filter === 'rent') matchesFilter = l.deal === 'rent';
      if (filter === 'furnished') matchesFilter = l.furnished === true || !!l.furnishing;
      if (filter === '5+') matchesFilter = (l.seats ?? 0) >= 5;
      if (filter === '4-') matchesFilter = (l.seats ?? 0) <= 4;
      if (filter === '2+') matchesFilter = (l.max_guests ?? 0) >= 2;
      return matchesTerm && matchesFilter;
    });
  }, [listings, q, filter]);

  if (!enabled) {
    return (
      <ComingSoon
        type={type}
        title={copy.title}
        description={`${typeLabel(type)} is part of Rence Homes, currently preparing verified inventory for public release. Leave us a note and we will notify you first.`}
      />
    );
  }

  const filterOptions =
    type === 'house'
      ? [['all', 'All houses'], ['sale', 'For sale'], ['rent', 'For rent'], ['furnished', 'Furnished']]
      : type === 'stay'
        ? [['all', 'All stays'], ['2+', 'Sleeps 2+'], ['furnished', 'Fully furnished']]
        : [['all', 'All vehicles'], ['5+', '5+ seats'], ['4-', 'Up to 4 seats']];

  return (
    <>
      <PageHero eyebrow={typeLabel(type)} title={copy.title} description={copy.description} image={fallbackImage(type)}>
        <p className="text-sm font-medium text-white/80">{copy.spec}</p>
      </PageHero>
      <Section className="py-10 sm:py-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeading title={`${filtered.length} listing${filtered.length === 1 ? '' : 's'} available`} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by area or name" className="pl-9 sm:w-64" aria-label="Search listings" />
            </div>
            <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-48" aria-label="Filter listings">
              {filterOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[350px]" />)}
          {!loading && filtered.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
        {!loading && !error && !filtered.length && <div className="mt-6">{listings?.length ? <p className="text-sm text-ink-muted">No listings match your filters.</p> : <EmptyListings type={type} />}</div>}
        {error && (
          <div className="mt-6 rounded-xl border border-danger/20 bg-white p-6 text-sm text-danger">
            {error}{' '}
            <button type="button" onClick={reload} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
          <p className="text-xs font-semibold text-ink-muted">Also across Rence Homes</p>
          <div className="flex flex-wrap gap-5 text-sm font-semibold">
            {SIBLING_CATEGORIES.filter((m) => m.type !== type).map((m) => (
              <Link key={m.to} to={m.to} className="text-navy hover:text-brand-green">
                {m.label} →
              </Link>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
