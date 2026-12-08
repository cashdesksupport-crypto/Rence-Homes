import { MapPin, Phone, MessageCircle, Mail, Clock, Navigation } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, EnquiryForm } from '../../components/public/shared';
import { mapsLink, waLink, telLink, mailLink } from '../../lib/links';
import { Button } from '../../components/ui';

export default function Contact() {
  const { settings } = useSite();
  const officeMap = 'https://www.google.com/maps?q=Philadelphia+House+Nairobi';
  const cards = [
    { icon: Phone, label: 'Call us', value: settings.phone, href: telLink(settings.phone) },
    { icon: MessageCircle, label: 'WhatsApp', value: `+${settings.whatsapp}`, href: waLink(settings.whatsapp, 'Hello Rence Homes, I have a question.') },
    { icon: Mail, label: 'Email', value: settings.email, href: mailLink(settings.email) },
    { icon: MapPin, label: 'Office', value: settings.address, href: officeMap },
  ];

  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to the Rence Homes team" description="Call, WhatsApp, email or visit the office on the 4th floor of Philadelphia House in Nairobi. We reply within one working day." image="/images/nairobi-skyline.jpg" />

      <Section className="py-12 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {cards.map((c) => (
                <a key={c.label} href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="group flex items-start gap-4 rounded-xl bg-white p-5 shadow-card ring-1 ring-line transition hover:shadow-float">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy group-hover:bg-navy group-hover:text-white">
                    <c.icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{c.label}</p>
                    <p className="tabular mt-0.5 break-words text-sm font-semibold text-ink">{c.value}</p>
                  </div>
                </a>
              ))}
            </div>
            <div className="flex items-start gap-4 rounded-xl bg-white p-5 shadow-card ring-1 ring-line">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
                <Clock className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Office hours</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">Monday – Friday, 8:00 am – 5:00 pm</p>
                <p className="text-sm text-ink-muted">Saturday site visits by appointment.</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-line">
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <MapPin className="h-4 w-4 text-brand-green" /> {settings.address}
                </div>
                <Button href={officeMap} variant="secondary" size="sm" icon={<Navigation className="h-4 w-4" />}>
                  Directions
                </Button>
              </div>
              <div className="relative aspect-[16/7] bg-mist">
                <img src="/images/nairobi-skyline.jpg" alt="Nairobi, where our office is located" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute bottom-3 left-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink">Open in Google Maps for the exact office pin</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-line sm:p-8 lg:col-span-3">
            <SectionHeading eyebrow="Enquiry" title="Send us a message" description="Tell us what you are looking for — a plot, a building to manage or advice before you buy. We save the message and route it to the right agent." />
            <div className="mt-6">
              <EnquiryForm defaultProject="a general enquiry" />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
