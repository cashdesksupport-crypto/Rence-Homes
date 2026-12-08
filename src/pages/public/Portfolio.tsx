import { useFetch } from '../../lib/hooks';
import type { Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, ProjectCard, EnquiryForm } from '../../components/public/shared';
import { Reveal } from '../../components/Reveal';

export default function Portfolio() {
  const { settings } = useSite();
  const { data: portfolio, loading } = useFetch<Project[]>('/public/projects?kind=portfolio');
  const { data: land } = useFetch<Project[]>('/public/projects?kind=land_project');

  const management = (portfolio || []).filter((p) => p.name.toLowerCase().includes('management'));
  const consultancy = (portfolio || []).filter((p) => p.name.toLowerCase().includes('consultancy'));
  const completed = (portfolio || []).filter((p) => !management.includes(p) && !consultancy.includes(p));

  const sections = [
    { title: 'Commercial property management', items: management, text: 'Lettings, rent collection, maintenance coordination and monthly owner reports for commercial buildings.' },
    { title: 'Property consultancy', items: consultancy, text: 'Title searches, site visits, valuation guidance and due diligence for buyers and sellers.' },
    { title: 'Completed schemes', items: completed, text: 'Sold-out land schemes where titles have transferred to owners.' },
  ].filter((g) => g.items.length > 0 || loading);

  return (
    <>
      <PageHero
        eyebrow="Portfolio"
        title="What we do beyond selling land"
        description="Rence Homes manages commercial buildings, advises buyers and sellers, and has delivered land schemes now home to families across Kajiado."
        image="/images/commercial.jpg"
      >
        <p className="text-sm font-medium text-white/80">
          {(land || []).length} active land projects · 3 core service lines · Registered {settings.registered}
        </p>
      </PageHero>

      <Section className="py-12 sm:py-16">
        <div className="space-y-12">
          {sections.map((group) => (
            <div key={group.title}>
              <SectionHeading title={group.title} description={group.text} />
              <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {loading && [0, 1].map((i) => <div key={i} className="skeleton h-[280px]" />)}
                {!loading && group.items.map((p, i) => (
                  <Reveal key={p.id} delay={i * 60}>
                    <ProjectCard project={p} />
                  </Reveal>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-16 grid gap-8 rounded-2xl bg-navy p-6 text-white sm:p-8 lg:grid-cols-2">
          <SectionHeading eyebrow="Work with us" title="Own a building or need advice before you buy?" description="Tell us what you need. We manage buildings for owners and carry out due diligence for buyers." />
          <div className="rounded-xl bg-white p-5 text-ink">
            <EnquiryForm defaultProject="commercial property management or consultancy" />
          </div>
        </div>
      </Section>
    </>
  );
}
