'use client';

import Link from 'next/link';
import { MapPin, Phone, Mail, Clock, MessageCircle } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import StoreLogo from '@/components/ui/Logo';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import { fullAddress, httpsUrl, telHref, whatsappHref } from '@/lib/storefrontProfile';

export default function Footer() {
  const { t } = useLanguageStore();
  const profile = useStorefront();
  const { contact, hours } = profile;
  const address = fullAddress(profile);
  const phoneHref = telHref(contact.phone);
  const chatHref = whatsappHref(contact.whatsapp);
  const hourRows = [
    { days: t.weekdays, time: hours.weekday },
    { days: t.weekends, time: hours.weekend },
  ].filter((row) => row.time);
  const socials = [
    { label: 'Facebook', href: httpsUrl(profile.social.facebook) },
    { label: 'Instagram', href: httpsUrl(profile.social.instagram) },
    { label: 'TikTok', href: httpsUrl(profile.social.tiktok) },
  ].filter((link): link is { label: string; href: string } => Boolean(link.href));

  const columns = [
    {
      title: t.quickLinks,
      links: [
        { href: '/cars', label: t.ourFleet },
        { href: '/reserve', label: t.bookNow },
        { href: '/about', label: t.aboutUs },
        { href: '/blog', label: t.blog },
        { href: '/contact', label: t.contact },
      ],
    },
    {
      title: t.vehicleTypes,
      links: [
        { href: '/cars?category=economy', label: t.economyCars },
        { href: '/cars?category=compact', label: t.compactCars },
        { href: '/cars?category=sedan', label: t.sedanCars },
        { href: '/cars?category=suv', label: t.suvCars },
        { href: '/cars?category=luxury', label: t.luxuryCars },
        { href: '/cars?category=sports', label: t.sportsCars },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
          <div>
            <StoreLogo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-text-secondary">
              {profile.tagline ?? t.storeDesc.replace('{company}', profile.name)}
            </p>
            {socials.length > 0 && (
              <nav className="mt-4 flex flex-wrap gap-3 text-sm" aria-label={t.followUs}>
                {socials.map((link) => (
                  <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" className="text-text-secondary hover:text-accent">
                    {link.label}
                  </a>
                ))}
              </nav>
            )}
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="mb-4 text-sm font-semibold text-text-primary">{column.title}</h4>
              <ul className="space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-text-secondary transition-colors hover:text-accent">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="mb-4 text-sm font-semibold text-text-primary">{t.contactUs}</h4>
            <ul className="space-y-3 text-sm text-text-secondary">
              {address && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                  {address}
                </li>
              )}
              {phoneHref && (
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <a href={phoneHref} className="hover:text-accent">{contact.phone}</a>
                </li>
              )}
              {chatHref && (
                <li className="flex items-center gap-2.5">
                  <MessageCircle className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <a href={chatHref} target="_blank" rel="noopener noreferrer" className="hover:text-accent">WhatsApp</a>
                </li>
              )}
              {contact.email && (
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <a href={`mailto:${contact.email}`} className="hover:text-accent">{contact.email}</a>
                </li>
              )}
              <li>
                <Link href="/contact" className="font-medium text-accent hover:underline">{t.whereToFindUs} →</Link>
              </li>
            </ul>
            {hourRows.length > 0 && (
              <div className="mt-5 rounded-xl border border-border bg-bg-primary p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted">
                  <Clock className="h-3.5 w-3.5" aria-hidden />{t.workingHours}
                </p>
                <dl className="space-y-1 text-sm">
                  {hourRows.map((row) => (
                    <div key={row.days} className="flex justify-between gap-4">
                      <dt className="text-text-secondary">{row.days}</dt>
                      <dd className="font-medium tabular-nums text-text-primary">{row.time}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-sm text-text-muted md:flex-row">
          <p>&copy; {new Date().getFullYear()} {profile.name}. {t.allRightsReserved}</p>
          <div className="flex items-center gap-6">
            <Link href="/contact" className="hover:text-text-secondary">{t.contact}</Link>
            <Link href="/auth/login" className="hover:text-text-secondary">{t.login}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
