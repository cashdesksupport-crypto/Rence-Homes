import { Landmark, Building2, Search, MapPin, FileCheck2, Handshake, PhoneCall, MessageCircle, CheckCircle2 } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, EnquiryForm } from '../../components/public/shared';
import { Reveal } from '../../components/Reveal';
import { Button } from '../../components/ui';
import { waLink } from '../../lib/links';

const services = [
  {
    num: '01',
    icon: Landmark,
    title: 'Land sales',
    image: '/images/kitengela.jpg',
    lead: 'Verified plots with title deeds, beacons and clear payment plans.',
    points: ['50 × 100 plots in Oltepesi, Kitengela Phase 3 and Kiserian', 'Freehold titles and beacons on every plot', 'Cash prices or deposit plus monthly instalments', 'Site visits arranged with a dedicated agent'],
  },
  {
    num: '02',
    icon: Building2,
    title: 'Commercial property management',
    image: '/images/commercial.jpg',
    lead: 'We look after buildings so owners can focus on everything else.',
    points: ['Lettings and tenant screening', 'Rent collection and owner statements', 'Maintenance coordination with vetted contractors', 'Monthly reports on occupancy and income'],
  },
  {
    num: '03',
    icon: Search,
    title: 'Property consultancy',
    image: '/images/consultancy.jpg',
    lead: 'Know exactly what you are buying before you pay for it.',
    points: ['Title searches and verification', 'Accompanied site visits', 'Valuation guidance based on recent sales', 'Due diligence reports for buyers and sellers'],
  },
];

const steps = [
  { icon: PhoneCall, title: 'Talk to us', text: 'Call, WhatsApp or send an enquiry. Tell us your budget and preferred area.' },
  { icon: MapPin, title: 'Visit the site', text: 'Your agent shares the exact location link and meets you at the project.' },
  { icon: FileCheck2, title: 'Reserve with a deposit', text: 'Choose a plot, record a deposit and agree a payment plan in writing.' },
  { icon: Handshake, title: 'Get your title', text: 'We process the transfer and keep every payment recorded until completion.' },
];

export default function Services() {
  const { settings } = useSite();
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Three ways we help you with property"
        description="Land acquisitions, commercial property management and advisory consultancy — paired with direct houses, short stays and fleet operations."
        image="/images/consultancy.jpg"
      />

      <Section className="py-12 sm:py-16">
        <div className="space-y-8">
          {services.map((s, i) => (
            <Reveal key={s.title}>
              <article className="grid items-stretch overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-5">
                <div className={`relative min-h-[240px] lg:col-span-2 ${i % 2 === 1 ? 'lg:order-2' : ''}`}>
                  <img src={s.image} alt={s.title} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                </div>
                <div className="p-6 sm:p-9 lg:col-span-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-green/10 text-brand-green">
                      <s.icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink-muted">{s.num}</span>
                  </div>
                  <h2 className="mt-4 text-2xl font-bold text-ink">{s.title}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{s.lead}</p>
                  <ul className="mt-5 grid gap-2.5 text-sm text-ink sm:grid-cols-2">
                    {s.points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" /> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </Section>

      <div className="bg-navy text-white">
        <Section className="py-16">
          <SectionHeading eyebrow="How it works" title="From first call to title deed" description="A simple, recorded process so you always know what has happened and what is next." align="center" />
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => (
              <li key={step.title} className="rounded-xl bg-white/5 p-5 ring-1 ring-white/15">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-green text-white">
                  <step.icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-mono text-xs text-white/60">0{i + 1}</p>
                <h3 className="mt-1 text-base font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-white/75">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to ask about your services.')} variant="whatsapp" icon={<MessageCircle className="h-4 w-4" />}>
              Ask on WhatsApp
            </Button>
            <Button to="/contact" variant="light">
              Send an enquiry
            </Button>
          </div>
        </Section>
      </div>

      <Section className="py-12 sm:py-16">
        <div className="grid gap-8 rounded-2xl border border-line bg-white p-6 sm:p-8 lg:grid-cols-2">
          <SectionHeading eyebrow="Get started" title="Tell us which service you need" description="We will route your message to the right advisor and reply within one working day." />
          <EnquiryForm defaultProject="your services" />
        </div>
      </Section>
    </>
  );
}
