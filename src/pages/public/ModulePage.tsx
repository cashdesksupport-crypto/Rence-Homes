import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, ListingType } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, ListingCard, EmptyListings, ComingSoon, fallbackImage } from '../../components/public/shared';
import { Input, Select } from '../../components/ui';
import { typeLabel } from '../../lib/constants';

const OTHER_MODULES: { type: ListingType; to: string; label: string; image: string }[] = [
  { type: 'land', to: '/land', label: 'Land for sale', image: '/images/oltepesi.jpg' },
  { type: 'house', to: '/houses', label: 'Houses', image: '/images/house-sample.jpg' },
  { type: 'stay', to: '/short-stays', label: 'Short stays', image: '/images/stay-sample.jpg' },
  { type: 'car', to: '/car-hire', label: 'Car hire', image: '/images/car-sample.jpg' },
];

const COPY: Record<Exclude<ListingType, 'land'>, { title: string; description: string; tag: string }> = {
  house: {
    title: 'Houses for sale and rent',
    description: 'Family homes and apartments across Nairobi and Kajiado, with bedrooms, bathrooms and furnishing listed up front.',
    tag: 'Sale & rental',
  },
  stay: {
    title: 'Furnished short stays',
    description: 'Fully furnished apartments with clear nightly rates, minimum nights and instant booking requests.',
    tag: 'Nightly rates',
  },
  car: {
    title: 'Car hire with a driver',
    description: 'Clean, insured SUVs and crossovers with clear daily rates. Insurance and driver details stay private until booking.',
    tag: 'Daily rates',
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
        description={`${typeLabel(type)} is part of Rence Homes, but it is not open for public booking yet. Leave us a message and we will let you know as soon as real inventory is available.`}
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
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm text-white/90 backdrop-blur">{copy.tag}</span>
      </PageHero>
      <Section className="py-10 sm:py-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeading title={`${filtered.length} listing${filtered.length === 1 ? '' : 's'}`} />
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
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[360px]" />)}
          {!loading && filtered.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
        {!loading && !error && !filtered.length && <div className="mt-6">{listings?.length ? <p className="text-sm text-ink-muted">No listings match your filters.</p> : <EmptyListings type={type} />}</div>}
        {error && (
          <div className="mt-6 rounded-xl bg-white p-6 text-sm text-danger ring-1 ring-danger/20">
            {error}{' '}
            <button type="button" onClick={reload} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        <div className="mt-14 border-t border-line pt-10">
          <SectionHeading eyebrow="Also at Rence Homes" title="Browse other categories" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {OTHER_MODULES.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                className={`group relative flex aspect-[16/9] items-end overflow-hidden rounded-xl text-white shadow-card ring-1 transition hover:-translate-y-0.5 hover:shadow-float ${
                  m.type === type ? 'ring-2 ring-brand-green' : 'ring-line'
                }`}
              >
                <img src={m.image} alt={m.label} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/40 to-transparent" />
                <div className="relative flex w-full items-center justify-between p-3.5">
                  <span className="text-sm font-bold">{m.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
