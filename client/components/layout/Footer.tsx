'use client';

import Link from 'next/link';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import StoreLogo from '@/components/ui/Logo';
import { storefrontBrand } from '@/lib/brand';

export default function Footer() {
  const { t } = useLanguageStore();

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
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-text-secondary">{t.footerDesc}</p>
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
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                {storefrontBrand.address}
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                <a href={storefrontBrand.phoneHref} className="hover:text-accent">{storefrontBrand.phone}</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                <a href={`mailto:${storefrontBrand.email}`} className="hover:text-accent">{storefrontBrand.email}</a>
              </li>
            </ul>
            <div className="mt-5 rounded-xl border border-border bg-bg-primary p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden />{t.workingHours}
              </p>
              <dl className="space-y-1 text-sm">
                {storefrontBrand.hours.map((h) => (
                  <div key={h.days} className="flex justify-between gap-4">
                    <dt className="text-text-secondary">{h.days}</dt>
                    <dd className="font-medium tabular-nums text-text-primary">{h.time}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-sm text-text-muted md:flex-row">
          <p>&copy; {new Date().getFullYear()} {storefrontBrand.name}. {t.allRightsReserved}</p>
          <div className="flex items-center gap-6">
            <Link href="/contact" className="hover:text-text-secondary">{t.contact}</Link>
            <Link href="/auth/login" className="hover:text-text-secondary">{t.login}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
