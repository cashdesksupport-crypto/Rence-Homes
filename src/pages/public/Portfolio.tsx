import { useFetch } from '../../lib/hooks';
import type { Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, ProjectCard, EnquiryForm } from '../../components/public/shared';
import { Reveal } from '../../components/Reveal';
import { Building2, ClipboardCheck, KeyRound } from 'lucide-react';

export default function Portfolio() {
  const { settings } = useSite();
  const { data: portfolio, loading } = useFetch<Project[]>('/public/projects?kind=portfolio');
  const { data: land } = useFetch<Project[]>('/public/projects?kind=land_project');

  const management = (portfolio || []).filter((p) => p.name.toLowerCase().includes('management'));
  const consultancy = (portfolio || []).filter((p) => p.name.toLowerCase().includes('consultancy'));
  const completed = (portfolio || []).filter((p) => !management.includes(p) && !consultancy.includes(p));

  return (
    <>
      <PageHero eyebrow="Portfolio" title="What we do beyond selling land" description="Rence Homes manages commercial buildings, advises buyers and sellers, and has delivered land schemes that are now home to families." image="/images/commercial.jpg" />

      <Section className="py-12 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: KeyRound, label: 'Land projects', value: String((land || []).length) },
            { icon: Building2, label: 'Service lines', value: '3' },
            { icon: ClipboardCheck, label: 'Registered', value: settings.registered },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-card ring-1 ring-line">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy/10 text-navy">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular text-xl font-bold text-ink">{s.value}</p>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 space-y-12">
          {[
            { title: 'Commercial property management', items: management, text: 'Lettings, rent collection, maintenance coordination and monthly owner reports for residential and commercial buildings.' },
            { title: 'Property consultancy', items: consultancy, text: 'Title searches, site visits, valuation guidance and due diligence for buyers and sellers.' },
            { title: 'Completed schemes', items: completed, text: 'Land projects that sold out, with titles transferred to buyers.' },
          ].map((group) => (
            <div key={group.title}>
              <SectionHeading title={group.title} description={group.text} />
              <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {loading && [0, 1].map((i) => <div key={i} className="skeleton h-[280px]" />)}
                {!loading && group.items.map((p, i) => (
                  <Reveal key={p.id} delay={i * 60}>
                    <ProjectCard project={p} />
                  </Reveal>
                ))}
                {!loading && !group.items.length && (
                  <div className="rounded-xl border border-dashed border-line bg-white p-6 text-sm text-ink-muted md:col-span-2 lg:col-span-3">
                    Case studies for {group.title.toLowerCase()} will be added as they are approved by clients.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-16 grid gap-8 rounded-2xl bg-navy p-6 text-white sm:p-8 lg:grid-cols-2">
          <SectionHeading eyebrow="Work with us" title="Own a building or need advice before you buy?" description="Tell us what you need. We manage buildings for owners and carry out due diligence for buyers." />
          <div className="rounded-xl bg-white p-5 text-ink shadow-float">
            <EnquiryForm defaultProject="commercial property management or consultancy" />
          </div>
        </div>
      </Section>
    </>
  );
}
