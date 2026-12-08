import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, Phone, X, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '../Logo';
import { SiteProvider, useSite } from '../../contexts/SiteContext';
import { useFetch } from '../../lib/hooks';
import type { Listing } from '../../lib/types';
import { waLink, telLink, mailLink } from '../../lib/links';


const baseNav = [
  { to: '/', label: 'Home', end: true },
  { to: '/land', label: 'Land' },
  { to: '/projects', label: 'Projects' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/services', label: 'Services' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function Header() {
  const { settings } = useSite();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  const nav = [
    ...baseNav.slice(0, 2),
    ...(settings.module_houses ? [{ to: '/houses', label: 'Houses' }] : []),
    ...(settings.module_stays ? [{ to: '/short-stays', label: 'Short stays' }] : []),
    ...(settings.module_cars ? [{ to: '/car-hire', label: 'Car hire' }] : []),
    ...baseNav.slice(2),
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-md px-3 py-2 text-[13px] font-semibold transition-colors lg:px-2 xl:px-2.5 ${isActive ? 'text-navy' : 'text-ink-muted hover:text-navy hover:bg-navy/5'}`;

  return (
    <>
      <header
        className={`sticky top-0 z-50 w-full bg-white/95 backdrop-blur transition-shadow ${scrolled ? 'shadow-card' : 'border-b border-line'}`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo size={42} to="/" />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to make an enquiry.')}
              target="_blank"
              rel="noreferrer"
              className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand-green px-4 text-[13px] font-semibold text-white shadow-sm transition hover:bg-green-deep sm:inline-flex"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
            <a
              href={telLink(settings.phone)}
              className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold text-navy ring-1 ring-line hover:bg-mist md:inline-flex"
              aria-label={`Call ${settings.phone}`}
            >
              <Phone className="h-4 w-4" /> <span className="tabular">{settings.phone}</span>
            </a>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-nav-menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-navy ring-1 ring-line hover:bg-mist lg:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div id="mobile-nav-menu" className="fixed inset-x-0 bottom-0 top-[72px] z-40 overflow-y-auto bg-white shadow-float lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-4" aria-label="Mobile">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `border-b border-line py-3.5 text-[15px] font-semibold ${isActive ? 'text-navy' : 'text-ink'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-4 flex flex-col gap-2 pb-6">
              <a
                href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to make an enquiry.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-green text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
              </a>
              <a
                href={telLink(settings.phone)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-navy text-sm font-semibold text-white"
              >
                <Phone className="h-4 w-4" /> Call {settings.phone}
              </a>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}

function Footer() {
  const { settings } = useSite();
  const { data: landListings } = useFetch<Listing[]>('/public/listings?type=land&limit=4');
  const year = new Date().getFullYear();

  const quickLinks = [
    { to: '/land', label: 'Land for sale' },
    { to: '/projects', label: 'Projects' },
    { to: '/portfolio', label: 'Portfolio' },
    { to: '/services', label: 'Services' },
    { to: '/about', label: 'About us' },
    { to: '/contact', label: 'Contact' },
  ];
  const modules = [
    ...(settings.module_houses ? [{ to: '/houses', label: 'Houses' }] : []),
    ...(settings.module_stays ? [{ to: '/short-stays', label: 'Short stays' }] : []),
    ...(settings.module_cars ? [{ to: '/car-hire', label: 'Car hire' }] : []),
  ];

  return (
    <footer className="mt-20 bg-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <Logo size={44} light wordmark={false} />
          <p className="mt-3 font-display text-xl font-bold tracking-wide">RENCE HOMES</p>
          <p className="text-sm text-white/70">{settings.tagline}</p>
          <ul className="mt-5 space-y-2.5 text-sm text-white/80">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" /> {settings.address}
            </li>
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" />{' '}
              <a href={telLink(settings.phone)} className="tabular hover:text-white">
                {settings.phone}
              </a>
            </li>
            <li className="flex gap-2.5 break-all">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" />
              <a href={mailLink(settings.email)} className="hover:text-white">
                {settings.email}
              </a>
            </li>
          </ul>
        </div>
        <div className="lg:col-span-2">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-white/60">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {quickLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-white/85 hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-white/60">Current projects</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {(landListings || []).slice(0, 4).map((l) => (
              <li key={l.id}>
                <Link to={`/listing/${l.id}`} className="text-white/85 hover:text-white">
                  {l.location?.split(',')[0]} — {l.title.split('—')[0].trim()}
                </Link>
              </li>
            ))}
            {modules.map((m) => (
              <li key={m.to}>
                <Link to={m.to} className="text-white/85 hover:text-white">
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-white/60">Talk to us</h3>
          <p className="mt-4 text-sm text-white/75">
            WhatsApp is the fastest way to reach the team. Send a message and an agent will reply with the exact
            location and payment details.
          </p>
          <a
            href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to make an enquiry.')}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-green px-4 text-sm font-semibold text-white hover:bg-green-deep"
          >
            <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
          </a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © {year} {settings.company_name}. Registered {settings.registered}. All rights reserved.
          </p>
          <Link to="/portal/login" className="underline-offset-2 hover:text-white hover:underline">
            Staff portal
          </Link>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <SiteProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main id="main" className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </SiteProvider>
  );
}
