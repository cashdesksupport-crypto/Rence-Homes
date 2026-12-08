import { MapPin, Phone, MessageCircle, Mail, Clock, Navigation } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';
import { PageHero, Section, SectionHeading, EnquiryForm } from '../../components/public/shared';
import { waLink, telLink, mailLink } from '../../lib/links';
import { Button } from '../../components/ui';

export default function Contact() {
  const { settings } = useSite();
  const officeMap = 'https://www.google.com/maps?q=Philadelphia+House+Nairobi';
  const cards = [
    { icon: Phone, label: 'Phone', value: settings.phone, href: telLink(settings.phone) },
    { icon: MessageCircle, label: 'WhatsApp', value: `+${settings.whatsapp}`, href: waLink(settings.whatsapp, 'Hello Rence Homes, I have a question.') },
    { icon: Mail, label: 'Email', value: settings.email, href: mailLink(settings.email) },
  ];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to the Rence Homes team"
        description="Call, WhatsApp, email or visit our office on the 4th floor of Philadelphia House in Nairobi. We reply within one working day."
        image="/images/nairobi-skyline.jpg"
      />

      <Section className="py-12 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid gap-3">
              {cards.map((c) => (
                <a key={c.label} href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="group flex items-start gap-4 rounded-xl border border-line bg-white p-4 transition hover:border-navy/30 hover:shadow-card">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy/10 text-navy transition group-hover:bg-navy group-hover:text-white">
                    <c.icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-muted">{c.label}</p>
                    <p className="tabular mt-0.5 break-words text-sm font-semibold text-ink">{c.value}</p>
                  </div>
                </a>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="relative aspect-[16/8] bg-mist">
                <img src="/images/nairobi-skyline.jpg" alt="Philadelphia House, Nairobi CBD" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              </div>
              <div className="space-y-3 p-5">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" />
                  <p className="text-sm font-semibold text-ink">{settings.address}</p>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
                  <div className="text-xs text-ink-muted">
                    <p className="font-semibold text-ink">Mon – Fri, 8:00 am – 5:00 pm</p>
                    <p>Saturday site visits by appointment</p>
                  </div>
                </div>
                <Button href={officeMap} variant="secondary" size="sm" full icon={<Navigation className="h-4 w-4" />}>
                  Open office directions
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8 lg:col-span-3">
            <SectionHeading eyebrow="Enquiry" title="Send us a message" description="Tell us what you are looking for — a plot, a building to manage or advice before you buy. We route every message directly to an advisor." />
            <div className="mt-6">
              <EnquiryForm defaultProject="a general enquiry" />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
