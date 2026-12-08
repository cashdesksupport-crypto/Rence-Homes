import { Building2 } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading } from '../../components/public/shared';
import { Reveal } from '../../components/Reveal';
import { Button } from '../../components/ui';
import { waLink } from '../../lib/links';
import { MessageCircle } from 'lucide-react';

const values = [
  { title: 'Integrity first', text: 'Titles, prices and payment plans are stated as they are. Nothing is published before Admin approves it.' },
  { title: 'Exact locations', text: 'Every project has a map pin and a meeting point, so buyers never waste a trip.' },
  { title: 'Clear pricing', text: 'Cash prices and instalment plans are published on every listing, with deposits recorded against reservations.' },
  { title: 'Responsive team', text: 'Enquiries reach the right agent and are followed up with a call or WhatsApp message the same day.' },
];

export default function About() {
  const { settings } = useSite();
  return (
    <>
      <PageHero eyebrow="About Rence Homes" title="Real Estate Redefined." description="A Nairobi-based property company registered on 3 November 2022, helping Kenyans buy land with confidence while managing and advising on property for owners." image="/images/nairobi-skyline.jpg" />

      <Section className="py-14 sm:py-20">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <Reveal>
            <img src="/images/team.jpg" alt="Rence Homes team" loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover shadow-card" />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white p-4 shadow-card ring-1 ring-line">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Registered</p>
                <p className="mt-1 text-base font-bold text-ink">{settings.registered}</p>
              </div>
              <div className="rounded-xl bg-white p-4 shadow-card ring-1 ring-line">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Office</p>
                <p className="mt-1 text-sm font-semibold leading-snug text-ink">{settings.address}</p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <SectionHeading eyebrow="Our story" title="One team for land, buildings and advice" />
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-muted">
              <p>
                Rence Homes Limited was registered on 3 November 2022 to make property transactions in Kenya simpler and more
                transparent. We started with land in Kajiado County — Oltepesi, Kitengela and Kiserian — where buyers needed
                clear titles, exact locations and honest payment plans.
              </p>
              <p>
                Today the company runs three service lines: land sales, commercial property management and property
                consultancy. Houses, furnished short stays and car hire are being prepared behind the scenes and will open
                to the public once real inventory is ready.
              </p>
              <p>
                Behind the website is a working staff system: every listing is approved before it goes live, every enquiry
                reaches the right agent, and every deposit and instalment is recorded against the client's reservation.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to="/projects" variant="primary">
                See our projects
              </Button>
              <Button href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to learn more about your company.')} variant="whatsapp" icon={<MessageCircle className="h-4 w-4" />}>
                Chat with us
              </Button>
            </div>
          </Reveal>
        </div>
      </Section>

      <div className="bg-white">
        <Section className="py-14 sm:py-16">
          <SectionHeading eyebrow="What we stand for" title="Values that show up in how we work" align="center" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 60}>
                <div className="h-full rounded-xl border border-line bg-mist/60 p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy/10 text-navy">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-base font-bold text-ink">{v.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{v.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      </div>
    </>
  );
}
