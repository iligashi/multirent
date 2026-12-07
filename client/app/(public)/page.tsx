'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Search, ArrowRight, ShieldCheck, Headphones, Gauge, Truck, CalendarCheck, Car as CarIcon, MapPin, Phone,
} from 'lucide-react';
import api from '@/lib/api';
import CarCard from '@/components/cars/CarCard';
import { useLanguageStore } from '@/stores/languageStore';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import { telHref } from '@/lib/storefrontProfile';
import type { Car, Branch } from '@/types';

const categories = ['economy', 'compact', 'sedan', 'suv', 'luxury', 'van', 'sports'] as const;

const heroImage = 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1600&q=80';

export default function HomePage() {
  const { t } = useLanguageStore();
  const profile = useStorefront();
  const phoneHref = telHref(profile.contact.phone);
  const router = useRouter();
  const [featuredCars, setFeaturedCars] = useState<Car[] | null>(null);
  const [locations, setLocations] = useState<Branch[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    api.get('/cars/featured').then((r) => setFeaturedCars(r.data.cars)).catch(() => setFeaturedCars([]));
    api.get('/branches').then((r) => setLocations(r.data.branches)).catch(() => {});
  }, []);

  // The fleet page reads the same filters from the address.
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    if (category) params.set('category', category);
    router.push(`/cars${params.size ? `?${params}` : ''}`);
  };

  const steps = [
    { icon: Search, title: t.stepBrowseTitle, desc: t.stepBrowseDesc },
    { icon: CalendarCheck, title: t.stepBookTitle, desc: t.stepBookDesc },
    { icon: CarIcon, title: t.stepDriveTitle, desc: t.stepDriveDesc },
  ];

  const features = [
    { icon: Gauge, title: t.mileageUnlimited, desc: t.mileageDesc },
    { icon: Truck, title: t.pickUpService, desc: t.pickUpDesc },
    { icon: ShieldCheck, title: t.fullInsurance, desc: t.insuranceDesc },
    { icon: Headphones, title: t.customerSupport, desc: t.ctaSubtitle },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white to-bg-primary pt-28 pb-16 lg:pt-32 lg:pb-24">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-accent/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/5 px-3 py-1 text-xs font-semibold text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
              {profile.name}
            </p>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-text-primary sm:text-5xl lg:text-6xl">
              {t.heroHeadline}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-text-secondary">{profile.tagline ?? t.heroLead}</p>

            <form onSubmit={search} className="mt-8 rounded-2xl border border-border bg-white p-2 shadow-lg shadow-slate-900/5 sm:flex sm:items-center sm:gap-2">
              <label className="flex flex-1 items-center gap-2 px-3 py-2">
                <Search className="h-5 w-5 shrink-0 text-text-muted" aria-hidden />
                <span className="sr-only">{t.search}</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.brandOrModel}
                  className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                />
              </label>
              <div className="hidden h-8 w-px bg-border sm:block" aria-hidden />
              <label className="block px-3 py-2 sm:w-44">
                <span className="sr-only">{t.category}</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-transparent text-sm capitalize text-text-primary focus:outline-none"
                >
                  <option value="">{t.allCategories}</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <button type="submit" className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover sm:mt-0 sm:w-auto">
                {t.searchCars}
              </button>
            </form>

            {locations.length > 0 && (
              <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
                <MapPin className="h-4 w-4 text-accent" aria-hidden />
                {locations.map((l) => l.name).join(' · ')}
              </p>
            )}
          </div>

          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-bg-tertiary shadow-2xl shadow-slate-900/10">
              <Image src={heroImage} alt="" fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 50vw" />
            </div>
            {featuredCars?.[0] && (
              <Link
                href={`/cars/${featuredCars[0].slug}`}
                className="absolute -bottom-6 left-6 right-6 flex items-center justify-between gap-4 rounded-2xl border border-border bg-white/95 p-4 shadow-xl backdrop-blur sm:left-auto sm:w-80"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{t.featuredLabel}</p>
                  <p className="truncate font-semibold text-text-primary">{featuredCars[0].brand} {featuredCars[0].model}</p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="text-lg font-semibold text-accent">€{Number(featuredCars[0].price_per_day).toFixed(0)}</span>
                  <span className="block text-xs text-text-muted">{t.perDay}</span>
                </p>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Featured fleet */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-sm font-semibold text-accent">{t.ourFleet}</p>
              <h2 className="text-3xl font-semibold tracking-tight text-text-primary md:text-4xl">{t.featuredTitle}</h2>
            </div>
            <Link href="/cars" className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-accent/40 hover:text-accent md:self-auto">
              {t.viewAllCars} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          {featuredCars === null ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-border bg-white">
                  <div className="aspect-[16/10] animate-pulse bg-bg-tertiary" />
                  <div className="space-y-3 p-5">
                    <div className="h-5 w-2/3 animate-pulse rounded bg-bg-tertiary" />
                    <div className="h-4 w-1/3 animate-pulse rounded bg-bg-tertiary" />
                  </div>
                </div>
              ))}
            </div>
          ) : featuredCars.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center">
              <p className="text-text-secondary">{t.noCarsFound}</p>
              <Link href="/cars" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">{t.browseFleet}</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredCars.slice(0, 6).map((car) => <CarCard key={car.id} car={car} />)}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-white px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1280px]">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-2 text-sm font-semibold text-accent">{t.howItWorks}</p>
            <h2 className="text-3xl font-semibold tracking-tight text-text-primary md:text-4xl">{t.howItWorksTitle}</h2>
          </div>
          <ol className="grid gap-6 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="relative rounded-2xl border border-border bg-bg-primary p-6">
                <span className="absolute right-6 top-6 text-sm font-semibold tabular-nums text-text-muted">0{i + 1}</span>
                <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
                  <step.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="font-semibold text-text-primary">{step.title}</h3>
                <p className="mt-1.5 text-sm text-text-secondary">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why rent with us */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-12 max-w-2xl">
            <p className="mb-2 text-sm font-semibold text-accent">{t.whyUs}</p>
            <h2 className="text-3xl font-semibold tracking-tight text-text-primary md:text-4xl">{t.whyChoose}</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-border bg-white p-6 shadow-sm">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <f.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="font-semibold text-text-primary">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="relative mx-auto max-w-[1280px] overflow-hidden rounded-3xl bg-slate-900 px-6 py-14 text-center sm:px-12 lg:py-20">
          <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-accent/40 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-accent/30 blur-3xl" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">{t.readyAdventure}</h2>
            <p className="mx-auto mt-4 max-w-xl text-slate-300">{t.ctaSubtitle}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/reserve" className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover">
                {t.reserveNow} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              {phoneHref && (
                <a href={phoneHref} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10">
                  <Phone className="h-4 w-4" aria-hidden /> {profile.contact.phone}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
