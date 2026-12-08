import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Phone, ShieldCheck, Building2, Search, Landmark, Home as HomeIcon, BedDouble, Car } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Listing, Project } from '../../lib/types';
import { useSite } from '../../contexts/SiteContext';
import { waLink, telLink } from '../../lib/links';
import { Reveal } from '../../components/Reveal';
import { Section, SectionHeading, ListingCard, ProjectCard } from '../../components/public/shared';


const categories = [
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
    cta: 'Browse short stays',
  },
  {
    icon: Car,
    title: 'Car hire',
    subtitle: 'Insured 4x4 SUVs · Daily rates',
    image: '/images/car-sample.jpg',
    to: '/car-hire',
    cta: 'Browse car hire',
  },
];

const services = [
  {
    icon: Landmark,
    title: 'Land sales',
    text: 'Verified 50 x 100 plots in Oltepesi, Kitengela Phase 3 and Kiserian — with title deeds, beacons and clear payment plans.',
    image: '/images/kitengela.jpg',
    to: '/land',
  },
  {
    icon: Building2,
    title: 'Commercial property management',
    text: 'Lettings, rent collection, maintenance and monthly reports for building owners across Nairobi.',
    image: '/images/commercial.jpg',
    to: '/services',
  },
  {
    icon: Search,
    title: 'Property consultancy',
    text: 'Site visits, title searches and due diligence before you pay for land or property.',
    image: '/images/consultancy.jpg',
    to: '/services',
  },
];

const trust = [
  { icon: BadgeCheck, title: 'Verified listings', text: 'Every plot is checked for title and beacons before it goes live.' },
  { icon: MapPin, title: 'Exact locations', text: 'Google Maps pins and directions for every project, shared before you travel.' },
  { icon: ShieldCheck, title: 'Honest pricing', text: 'Cash prices and instalment plans are published, with no hidden fees.' },
  { icon: Phone, title: 'A team that answers', text: 'Call or WhatsApp 0700 288825 and speak to an agent the same day.' },
];

export default function Home() {
  const { settings } = useSite();
  const { data: featured, loading } = useFetch<Listing[]>('/public/listings?type=land&limit=3');
  const { data: moduleListings, loading: loadingModules } = useFetch<Listing[]>('/public/listings?type=house,stay,car&limit=3');
  const { data: projects } = useFetch<Project[]>('/public/projects?kind=land_project');
  const { data: portfolio } = useFetch<Project[]>('/public/projects?kind=portfolio');

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <img src="/images/hero-savanna.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <div className="hero-overlay absolute inset-0" />
        <div className="relative mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <p className="fade-up mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-emerald-300">Rence Homes Limited — {settings.tagline}</p>
          <h1 className="fade-up max-w-3xl text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-[56px]">
            Matching Value With Your Needs.
          </h1>
          <p className="fade-up mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Discover who we are. Land you can trust in Oltepesi, Kitengela Phase 3 and Kiserian, plus houses, furnished short stays and reliable car hire.
          </p>
          <div className="fade-up mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/land"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-navy shadow-sm transition hover:bg-mist"
            >
              Browse land <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to know more about your land for sale.')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-green px-6 text-sm font-semibold text-white transition hover:bg-green-deep"
            >
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
          </div>
          <p className="fade-up mt-6 text-sm text-white/70">
            <a href={telLink(settings.phone)} className="font-semibold text-white hover:underline">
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
        <SectionHeading eyebrow="Explore Rence Homes" title="Land, houses, short stays & car hire" description="Choose a category below to browse verified listings, rates and direct booking options." />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat, i) => (
            <Reveal key={cat.to} delay={i * 60}>
              <Link
                to={cat.to}
                className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl bg-navy text-white shadow-card ring-1 ring-line transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float"
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy/95 via-navy/45 to-navy/10" />
                <span className="absolute left-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-lg bg-white/95 text-brand-green shadow-sm">
                  <cat.icon className="h-4 w-4" />
                </span>
                <div className="relative p-4">
                  <p className="text-xs font-medium text-emerald-300">{cat.subtitle}</p>
                  <h3 className="mt-0.5 text-lg font-bold leading-tight">{cat.title}</h3>
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition group-hover:bg-brand-green">
                    {cat.cta} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Services */}
      <Section className="py-16 sm:py-20">
        <SectionHeading eyebrow="What we do" title="Land, management and consultancy under one roof" description="Rence Homes is a Nairobi-based property company registered in November 2022. We sell land, manage commercial buildings and advise buyers before they commit." />
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {services.map((s, i) => (
            <Reveal key={s.title} delay={i * 80}>
              <Link to={s.to} className="group flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-line transition hover:shadow-float">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img src={s.image} alt={s.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span className="absolute left-3 top-3 rounded-lg bg-white/95 p-2 text-brand-green">
                    <s.icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-bold text-ink">{s.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">{s.text}</p>
                  <span className="mt-4 text-sm font-semibold text-navy group-hover:text-brand-green">Learn more →</span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Featured land */}
      <div className="bg-mist">
        <Section className="py-16 sm:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="Featured land" title="Plots available now" description="Only approved, published listings appear here. Ask for the exact pin before you travel." />
            <Link to="/land" className="text-sm font-semibold text-navy hover:text-brand-green">
              View all land →
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {loading &&
              [0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-[360px]" />
              ))}
            {!loading && (featured || []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
          {!loading && !(featured || []).length && (
            <div className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-muted">
              New plots are being verified. Send us a WhatsApp message to hear about them first.
            </div>
          )}

          {/* Houses, short stays & car hire preview */}
          <div className="mt-14 border-t border-line pt-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading eyebrow="Homes, stays & fleet" title="Houses, short stays and car hire" description="Explore residential homes, furnished apartments and insured chauffeur-driven SUVs." />
              <div className="flex flex-wrap gap-3 text-sm font-semibold">
                <Link to="/houses" className="text-navy hover:text-brand-green">Houses →</Link>
                <Link to="/short-stays" className="text-navy hover:text-brand-green">Short stays →</Link>
                <Link to="/car-hire" className="text-navy hover:text-brand-green">Car hire →</Link>
              </div>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {loadingModules &&
                [0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-[360px]" />
                ))}
              {!loadingModules && (moduleListings || []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
            </div>
          </div>
        </Section>
      </div>

      {/* Projects */}
      <Section className="py-16 sm:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading eyebrow="Our projects" title="Three places you can visit this week" description="Oltepesi, Kitengela Phase 3 and Kiserian are our active land projects. Exact meeting points are arranged with your agent." />
          <Link to="/projects" className="text-sm font-semibold text-navy hover:text-brand-green">
            Project details →
          </Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {(projects || []).map((p, i) => (
            <Reveal key={p.id} delay={i * 70}>
              <ProjectCard project={p} compact />
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Why Rence */}
      <div className="bg-navy text-white">
        <Section className="grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-2">
          <Reveal>
            <img src="/images/team.jpg" alt="The Rence Homes team" loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover shadow-float" />
          </Reveal>
          <Reveal delay={100}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Why Rence Homes</p>
            <h2 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">One login, one team, one clear view of your purchase</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/80">
              Buying land should not mean chasing people across WhatsApp, notebooks and spreadsheets. Our agents keep every
              client, viewing, reservation and payment in one place, so you always know what happens next.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                'Every listing has photos and a map pin before it goes live.',
                'Admin approves every listing before it appears on this website.',
                'Deposits, balances and instalments are recorded against your reservation.',
                'You get a WhatsApp message with the location link before every visit.',
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> {line}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/about" className="inline-flex h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-navy hover:bg-mist">
                About Rence Homes
              </Link>
              <Link to="/contact" className="inline-flex h-11 items-center rounded-lg px-5 text-sm font-semibold text-white ring-1 ring-white/40 hover:bg-white/10">
                Talk to us
              </Link>
            </div>
          </Reveal>
        </Section>
      </div>

      {/* Portfolio preview */}
      <Section className="py-16 sm:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading eyebrow="Portfolio" title="Beyond land" description="Commercial property management, consultancy and completed schemes." />
          <Link to="/portfolio" className="text-sm font-semibold text-navy hover:text-brand-green">
            See the portfolio →
          </Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {(portfolio || []).slice(0, 3).map((p, i) => (
            <Reveal key={p.id} delay={i * 70}>
              <ProjectCard project={p} compact />
            </Reveal>
          ))}
        </div>
      </Section>

      {/* CTA */}
      <Section className="pb-4">
        <div className="relative overflow-hidden rounded-2xl bg-brand-green px-6 py-10 text-white sm:px-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold leading-tight sm:text-3xl">Ready to visit a plot?</h2>
              <p className="mt-2 text-[15px] text-white/85">
                Send a WhatsApp message or call {settings.phone}. An agent will share the exact location and arrange a visit.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a
                href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to arrange a site visit.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-green hover:bg-mist"
              >
                <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
              </a>
              <a
                href={telLink(settings.phone)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg px-6 text-sm font-semibold text-white ring-1 ring-white/50 hover:bg-white/10"
              >
                <Phone className="h-4 w-4" /> Call {settings.phone}
              </a>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
