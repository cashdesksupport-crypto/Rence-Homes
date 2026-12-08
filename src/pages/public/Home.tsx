import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Phone, ShieldCheck, Landmark, Home as HomeIcon, BedDouble, Car } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { waLink, telLink } from '../../lib/links';
import { Reveal } from '../../components/Reveal';
import { Section, SectionHeading, ListingCard, ProjectCard } from '../../components/public/shared';

const collections = [
  {
    icon: Landmark,
    title: 'Land for sale',
    subtitle: '50 × 100 plots · Ready titles',
    image: '/images/oltepesi.jpg',
    to: '/land',
    cta: 'Browse land',
  },
  {
    icon: HomeIcon,
    title: 'Houses',
    subtitle: 'Homes for sale & rent',
    image: '/images/house-sample.jpg',
    to: '/houses',
    cta: 'Browse houses',
  },
  {
    icon: BedDouble,
    title: 'Short stays',
    subtitle: 'Furnished suites · Nightly rates',
    image: '/images/stay-sample.jpg',
    to: '/short-stays',
    cta: 'Browse stays',
  },
  {
    icon: Car,
    title: 'Car hire',
    subtitle: 'Insured 4×4 SUVs · Daily rates',
    image: '/images/car-sample.jpg',
    to: '/car-hire',
    cta: 'Browse fleet',
  },
];

const pillars = [
  {
    num: '01',
    title: 'Land acquisitions',
    text: 'Verified 50 × 100 plots in Oltepesi, Kitengela Phase 3 and Kiserian — with freehold titles, beaconed boundaries, and structured payment plans.',
    to: '/land',
  },
  {
    num: '02',
    title: 'Commercial property management',
    text: 'Full lettings, rent reconciliation, maintenance oversight and monthly financial reporting for building owners across Nairobi.',
    to: '/services',
  },
  {
    num: '03',
    title: 'Property consultancy & due diligence',
    text: 'Official title searches, accompanied site visits and market valuation guidance before you commit capital.',
    to: '/services',
  },
];

const trust = [
  { icon: BadgeCheck, title: 'Verified titles', text: 'Title deeds and beacons verified before any plot goes live.' },
  { icon: MapPin, title: 'Exact map pins', text: 'Google Maps coordinates and directions shared before you travel.' },
  { icon: ShieldCheck, title: 'Published pricing', text: 'Cash prices and instalment schedules with zero hidden charges.' },
  { icon: Phone, title: 'Direct advisors', text: 'Speak with the assigned agent by phone or WhatsApp the same day.' },
];

export default function Home() {
  const { settings } = useSite();
  const { data: featured, loading } = useFetch<Listing[]>('/public/listings?type=land&limit=3');
  const { data: moduleListings, loading: loadingModules } = useFetch<Listing[]>('/public/listings?type=house,stay,car&limit=3');
  const { data: projects } = useFetch<Project[]>('/public/projects?kind=land_project');

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <img src="/images/hero-savanna.jpg" alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
        <div className="hero-overlay absolute inset-0" />
        <div className="relative mx-auto flex min-h-[72vh] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <p className="fade-up mb-3 text-xs font-semibold tracking-wider text-emerald-300">Rence Homes Limited · {settings.tagline}</p>
          <h1 className="fade-up max-w-3xl text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-[56px]">
            Matching Value With Your Needs.
          </h1>
          <p className="fade-up mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Verified land in Oltepesi, Kitengela Phase 3 and Kiserian alongside residential homes, furnished short stays and insured 4×4 car hire.
          </p>
          <div className="fade-up mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/land"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-navy transition hover:bg-mist"
            >
              Browse available land <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/projects"
              className="inline-flex h-12 items-center justify-center rounded-lg px-5 text-sm font-semibold text-white ring-1 ring-white/40 transition hover:bg-white/10"
            >
              Explore projects
            </Link>
          </div>
          <p className="fade-up mt-7 text-sm text-white/75">
            <a href={telLink(settings.phone)} className="tabular font-semibold text-white hover:underline">
              {settings.phone}
            </a>{' '}
            · {settings.address}
          </p>
        </div>
      </section>

      {/* Trust strip */}
      <div className="border-b border-line bg-white">
        <Section className="grid grid-cols-2 gap-x-6 gap-y-6 py-8 lg:grid-cols-4">
          {trust.map((item) => (
            <Reveal key={item.title} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-green/10 text-brand-green">
                <item.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </Section>
      </div>

      {/* Category image buttons */}
      <Section className="pt-14 sm:pt-16">
        <SectionHeading
          eyebrow="Collections"
          title="Four ways to engage with Rence Homes"
          description="Select a category to inspect live pricing, specifications, and direct site visit or booking options."
        />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {collections.map((cat, i) => (
            <Reveal key={cat.to} delay={i * 50}>
              <Link
                to={cat.to}
                className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl border border-line bg-navy text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float"
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-navy/40 to-transparent" />
                <div className="relative p-5">
                  <p className="text-xs font-medium text-emerald-300">{cat.subtitle}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold leading-tight">{cat.title}</h3>
                    <ArrowRight className="h-4 w-4 shrink-0 text-white/90 transition-transform duration-150 group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Curated Live Inventory */}
      <Section className="py-16 sm:py-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading eyebrow="Featured land" title="Verified plots available now" description="Every published plot includes title documentation, beaconed boundaries, and exact location pins." />
          <Link to="/land" className="text-sm font-semibold text-navy hover:text-brand-green">
            All land listings →
          </Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[350px]" />)}
          {!loading && (featured || []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
        {!loading && !(featured || []).length && (
          <div className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-muted">
            New plots are undergoing verification. Message us on WhatsApp to preview upcoming releases.
          </div>
        )}

        <div className="mt-14 border-t border-line pt-12">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="Homes, stays & fleet" title="Houses, short stays and car hire" description="Move-in homes, serviced suites, and chauffeur-driven 4×4 SUVs." />
            <div className="flex flex-wrap gap-4 text-sm font-semibold">
              <Link to="/houses" className="text-navy hover:text-brand-green">Houses →</Link>
              <Link to="/short-stays" className="text-navy hover:text-brand-green">Short stays →</Link>
              <Link to="/car-hire" className="text-navy hover:text-brand-green">Car hire →</Link>
            </div>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {loadingModules && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[350px]" />)}
            {!loadingModules && (moduleListings || []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        </div>
      </Section>

      {/* Advisory Pillars + Active Land Projects */}
      <div className="border-y border-line bg-white">
        <Section className="py-16 sm:py-20">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="What we do"
                title="Advisory, management and land under one roof"
                description={`Registered in Kenya on ${settings.registered}, Rence Homes unites transparent land sales with commercial property stewardship.`}
              />
              <div className="mt-8 divide-y divide-line border-y border-line">
                {pillars.map((item) => (
                  <Link key={item.num} to={item.to} className="group block py-4 transition-colors">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-base font-bold text-ink transition-colors group-hover:text-navy">
                        <span className="mr-2 font-mono text-xs text-brand-green">{item.num}.</span>
                        {item.title}
                      </h3>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-navy" />
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{item.text}</p>
                  </Link>
                ))}
              </div>
              <div className="mt-6 flex gap-4 text-sm font-semibold">
                <Link to="/services" className="text-navy hover:text-brand-green">Explore services →</Link>
                <Link to="/portfolio" className="text-ink-muted hover:text-navy">View portfolio →</Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="mb-5 flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-bold text-ink">Active land developments</h3>
                <Link to="/projects" className="text-sm font-semibold text-navy hover:text-brand-green">
                  All projects →
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {(projects || []).map((p, i) => (
                  <Reveal key={p.id} delay={i * 60}>
                    <ProjectCard project={p} compact />
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </Section>
      </div>

      {/* Why Rence */}
      <Section className="pt-16 sm:pt-20">
        <div className="grid items-stretch overflow-hidden rounded-2xl bg-navy text-white lg:grid-cols-2">
          <div className="relative min-h-[280px] lg:min-h-full">
            <img src="/images/team.jpg" alt="The Rence Homes advisory team" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <p className="text-xs font-semibold tracking-wider text-emerald-300">Why Rence Homes</p>
            <h2 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">One team, accountable from first viewing to title handover</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/80">
              Every viewing, reservation agreement and payment schedule is logged centrally by our advisors—so nothing gets lost across chats or paperwork.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-white/90">
              {[
                'Every listing is audited with verified photos and coordinates prior to publishing.',
                'Deposits, instalments and remaining balances track cleanly in real time.',
                'Dedicated agents confirm site pins and office appointments before every visit.',
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> {line}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to arrange a site visit or consultation.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-green px-5 text-sm font-semibold text-white transition hover:bg-green-deep"
              >
                <MessageCircle className="h-4 w-4" /> Arrange a visit
              </a>
              <Link to="/about" className="inline-flex h-11 items-center rounded-lg px-5 text-sm font-semibold text-white ring-1 ring-white/35 transition hover:bg-white/10">
                About Rence Homes
              </Link>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
