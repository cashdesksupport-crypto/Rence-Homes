import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, Phone, X, MapPin, MessageCircle } from 'lucide-react';
import { Logo } from '../Logo';
import { SiteProvider, useSite } from '../../contexts/SiteContext';
import { useFetch } from '../../lib/hooks';
import type { Listing } from '../../lib/types';
import { waLink, telLink, mailLink } from '../../lib/links';

const baseNav = [
  { to: '/land', label: 'Land' },
  { to: '/projects', label: 'Projects' },
  { to: '/services', label: 'Services' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function Header() {
  const { settings } = useSite();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  const nav = [
    baseNav[0],
    ...(settings.module_houses ? [{ to: '/houses', label: 'Houses' }] : []),
    ...(settings.module_stays ? [{ to: '/short-stays', label: 'Short stays' }] : []),
    ...(settings.module_cars ? [{ to: '/car-hire', label: 'Car hire' }] : []),
    ...baseNav.slice(1),
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu when the route changes (adjusted during render, not in an effect).
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setOpen(false);
  }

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
    `relative whitespace-nowrap shrink-0 px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 ${
      isActive
        ? 'text-navy font-semibold after:absolute after:inset-x-2.5 after:bottom-0 after:h-[2px] after:bg-navy'
        : 'text-ink-muted hover:text-ink'
    }`;

  return (
    <>
      <header
        className={`sticky top-0 z-50 w-full border-b border-line bg-white/95 backdrop-blur transition-shadow duration-150 ${scrolled ? 'shadow-card' : ''}`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="shrink-0">
            <Logo size={40} to="/" />
          </div>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={waLink(settings.whatsapp, 'Hello Rence Homes, I would like to make an enquiry.')}
              target="_blank"
              rel="noreferrer"
              className="hidden h-10 items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-brand-green px-4 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-green-deep sm:inline-flex"
            >
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-nav-menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-navy hover:bg-mist lg:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div id="mobile-nav-menu" className="fixed inset-x-0 bottom-0 top-[72px] z-40 overflow-y-auto bg-white shadow-float lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-4" aria-label="Mobile">
            <NavLink
              to="/"
              end
              onClick={() => setOpen(false)}
              className={({ isActive }) => `border-b border-line py-3.5 text-[15px] font-semibold ${isActive ? 'text-navy' : 'text-ink'}`}
            >
              Home
            </NavLink>
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) => `border-b border-line py-3.5 text-[15px] font-semibold ${isActive ? 'text-navy' : 'text-ink'}`}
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
    ...(settings.module_houses ? [{ to: '/houses', label: 'Houses' }] : []),
    ...(settings.module_stays ? [{ to: '/short-stays', label: 'Short stays' }] : []),
    ...(settings.module_cars ? [{ to: '/car-hire', label: 'Car hire' }] : []),
    { to: '/projects', label: 'Projects' },
    { to: '/services', label: 'Services' },
    { to: '/portfolio', label: 'Portfolio' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <footer className="mt-16 bg-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <Logo size={42} light wordmark={false} />
          <p className="mt-3 font-display text-lg font-bold tracking-tight">Rence Homes Limited</p>
          <p className="mt-0.5 text-sm text-white/75">{settings.tagline}</p>
          <ul className="mt-5 space-y-2.5 text-sm text-white/80">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> {settings.address}
            </li>
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <a href={telLink(settings.phone)} className="tabular hover:text-white">
                {settings.phone}
              </a>
            </li>
            <li className="flex gap-2.5 break-all">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <a href={mailLink(settings.email)} className="hover:text-white">
                {settings.email}
              </a>
            </li>
          </ul>
        </div>
        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold tracking-wider text-white/60">Explore</h3>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
            {quickLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-white/85 transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-5">
          <h3 className="text-xs font-semibold tracking-wider text-white/60">Active listings & direct support</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {(landListings || []).slice(0, 3).map((l) => (
              <li key={l.id}>
                <Link to={`/listing/${l.id}`} className="text-white/85 transition-colors hover:text-white">
                  {l.location?.split(',')[0]} — {l.title.split('—')[0].trim()}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-white/70">
            Office hours: Mon–Fri 8:00 am – 5:00 pm · Saturday site visits by appointment.
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-white/65 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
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
