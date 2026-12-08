import { useFetch } from '../../lib/hooks';
import type { Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, EnquiryForm } from '../../components/public/shared';
import { waLink } from '../../lib/links';
import { Button } from '../../components/ui';
import { CheckCircle2, MapPin, MessageCircle, Navigation, Tag } from 'lucide-react';

export default function Projects() {
  const { settings } = useSite();
  const { data: projects, loading } = useFetch<Project[]>('/public/projects?kind=land_project');
  const { data: listings } = useFetch<{ id: number; title: string; location: string }[]>('/public/listings?type=land');

  return (
    <>
      <PageHero
        eyebrow="Projects"
        title="Where we are selling right now"
        description="Three active land projects in Kajiado County, each with title deeds and a clear payment plan. Visit any of them this week."
        image="/images/kiserian.jpg"
      />

      <Section className="py-12 sm:py-16">
        <div className="space-y-10">
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[360px]" />)}
          {(projects || []).map((p, i) => {
            const listing = (listings || []).find((l) => l.location?.toLowerCase().includes(p.area.split(',')[0].toLowerCase()) || p.name.toLowerCase().includes(l.location.split(',')[0].toLowerCase()));
            return (
              <article key={p.id} className="grid items-stretch overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-2">
                <div className={`relative min-h-[260px] ${i % 2 === 1 ? 'lg:order-2' : ''}`}>
                  {p.image && <img src={p.image} alt={p.name} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
                </div>
                <div className="p-6 sm:p-8">
                  <div className="flex items-center gap-2 text-xs text-ink-muted">
                    <span className="font-semibold capitalize text-brand-green">{p.status.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.area}</span>
                  </div>
                  <h2 className="mt-1.5 text-2xl font-bold text-ink">{p.name}</h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{p.description}</p>
                  <dl className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-line bg-mist/50 p-3">
                      <dt className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <MapPin className="h-3.5 w-3.5" /> Plot size
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink">{p.plot_size ?? '—'}</dd>
                    </div>
                    <div className="rounded-lg border border-line bg-mist/50 p-3">
                      <dt className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <Tag className="h-3.5 w-3.5" /> Price
                      </dt>
                      <dd className="tabular mt-1 text-sm font-semibold text-navy">{p.price ?? 'Price on request'}</dd>
                    </div>
                  </dl>
                  {p.payment_terms && <p className="mt-3 text-sm text-ink-muted"><span className="font-semibold text-ink">Payment terms:</span> {p.payment_terms}</p>}
                  {!!p.features?.length && (
                    <ul className="mt-4 grid grid-cols-1 gap-1.5 text-sm text-ink sm:grid-cols-2">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-green" /> {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-6 flex flex-wrap gap-2">
                    {listing ? (
                      <Button to={`/listing/${listing.id}`} variant="primary">
                        View plots & enquire
                      </Button>
                    ) : (
                      <a href="#enquire" className="inline-flex h-11 items-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-accent">
                        Enquire about this project
                      </a>
                    )}
                    <Button href={waLink(settings.whatsapp, `Hello Rence Homes, I am interested in "${p.name}". Please share the location and payment details.`)} variant="whatsapp" icon={<MessageCircle className="h-4 w-4" />}>
                      WhatsApp
                    </Button>
                    {p.map_link && (
                      <Button href={p.map_link} variant="secondary" icon={<Navigation className="h-4 w-4" />}>
                        Open area map
                      </Button>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-ink-muted">Map links show the general area. Your agent shares the exact meeting point before the visit.</p>
                </div>
              </article>
            );
          })}
        </div>

        <div id="enquire" className="mt-16 grid gap-8 rounded-2xl border border-line bg-white p-6 sm:p-8 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Site visits" title="Arrange a visit to any project" description="Tell us which project you want to see and when. An agent will call you back with the meeting point and directions." />
            <ul className="mt-5 space-y-2 text-sm text-ink-muted">
              <li>· Visits run Monday to Saturday, by appointment.</li>
              <li>· Bring your ID if you intend to reserve a plot on the day.</li>
              <li>· Title searches can be arranged before you pay any balance.</li>
            </ul>
          </div>
          <EnquiryForm defaultProject="a site visit" />
        </div>
      </Section>
    </>
  );
}
