import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, ListingCard, EmptyListings, ProjectCard } from '../../components/public/shared';
import { Input, Select } from '../../components/ui';

export default function Land() {
  const { settings } = useSite();
  const { data: listings, loading, error, reload } = useFetch<Listing[]>('/public/listings?type=land');
  const { data: projects } = useFetch<Project[]>('/public/projects?kind=land_project');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('default');

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const rows = (listings || []).filter((l) => !term || `${l.title} ${l.location}`.toLowerCase().includes(term));
    if (sort === 'price_asc') return [...rows].sort((a, b) => Number(a.price ?? Number.MAX_SAFE_INTEGER) - Number(b.price ?? Number.MAX_SAFE_INTEGER));
    if (sort === 'price_desc') return [...rows].sort((a, b) => Number(b.price ?? 0) - Number(a.price ?? 0));
    return rows;
  }, [listings, q, sort]);

  return (
    <>
      <PageHero
        eyebrow="Land for sale"
        title="Own a plot you can stand on"
        description="Fifty by one hundred plots in Kajiado County with title deeds, water and power. Cash prices and instalment plans are published on every listing."
        image="/images/oltepesi.jpg"
      >
        <div className="flex flex-wrap gap-3 text-sm text-white/90">
          <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">KES 150,000 – KES 350,000</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">50 x 100 ft plots</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">Title deeds included</span>
        </div>
      </PageHero>

      <Section className="py-10 sm:py-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeading title={`${filtered.length} plot${filtered.length === 1 ? '' : 's'} available`} description={settings.phone ? `Questions? Call ${settings.phone} or WhatsApp the team.` : undefined} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by area or name" className="pl-9 sm:w-64" aria-label="Search land listings" />
            </div>
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Select value={sort} onChange={(e) => setSort(e.target.value)} className="pl-9 sm:w-52" aria-label="Sort listings">
                <option value="default">Sort: Newest first</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[360px]" />)}
          {!loading && filtered.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
        {!loading && !error && !filtered.length && <div className="mt-6">{listings?.length ? <p className="text-sm text-ink-muted">No listings match “{q}”.</p> : <EmptyListings type="land" />}</div>}
        {error && (
          <div className="mt-6 rounded-xl bg-white p-6 text-sm text-danger ring-1 ring-danger/20">
            {error} <button type="button" onClick={reload} className="ml-2 font-semibold underline">Try again</button>
          </div>
        )}
      </Section>

      {(projects || []).length > 0 && (
        <div className="bg-white">
          <Section className="py-14 sm:py-16">
            <SectionHeading eyebrow="Projects" title="Visit a project this week" description="Each project has a meeting point and a dedicated agent. Ask for the exact pin before you travel." />
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {projects!.map((p) => (
                <ProjectCard key={p.id} project={p} compact />
              ))}
            </div>
          </Section>
        </div>
      )}
    </>
  );
}
