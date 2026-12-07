'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Car, MapPin, Building2, ArrowRight } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import api from '@/lib/api';
import type { Branch } from '@/types';

export default function AboutPage() {
  const { t } = useLanguageStore();
  const profile = useStorefront();
  const [carCount, setCarCount] = useState<number | null>(null);
  const [branches, setBranches] = useState<Branch[] | null>(null);

  // Real figures from this company's own fleet and branches, never made-up numbers.
  useEffect(() => {
    api.get('/cars', { params: { limit: 1 } }).then((r) => setCarCount(r.data.total ?? null)).catch(() => {});
    api.get('/branches').then((r) => setBranches(r.data.branches ?? [])).catch(() => setBranches([]));
  }, []);

  const cities = new Set((branches ?? []).map((b) => b.city?.trim()).filter(Boolean));
  const stats = [
    { icon: Car, value: carCount, label: t.carsInFleet },
    { icon: MapPin, value: branches?.length ?? null, label: t.pickupLocations },
    { icon: Building2, value: branches ? cities.size : null, label: t.citiesServed },
  ].filter((item) => item.value !== 0);

  const story = profile.about ?? t.aboutDefaultStory.replace('{company}', profile.name);

  return (
    <div className="pt-28 pb-16">
      {/* Hero */}
      <section className="relative py-20 px-6 overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=1920&q=80')" }} />
        <div className="absolute inset-0 bg-bg-primary/85" />
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <p className="text-accent text-sm font-semibold mb-3">{t.aboutUs}</p>
            <h1 className="font-semibold tracking-tight text-4xl md:text-5xl text-text-primary mb-6">
              {t.aboutCompany.replace('{company}', profile.name)}
            </h1>
            <p className="text-text-secondary text-lg leading-relaxed">
              {profile.tagline ?? t.storeDesc.replace('{company}', profile.name)}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Story */}
      <section className="py-20 px-6">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
          <div>
            <p className="text-accent text-sm font-semibold mb-3">{t.ourStory}</p>
            <h2 className="font-semibold tracking-tight text-3xl text-text-primary mb-6">{profile.name}</h2>
            {story.split(/\n{2,}/).map((paragraph, i) => (
              <p key={i} className="text-text-secondary leading-relaxed mb-4 whitespace-pre-line">
                {paragraph}
              </p>
            ))}
            <Link href="/cars" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
              {t.ourFleet} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {stats.map((item) => (
              <div key={item.label} className="bg-white border border-border rounded-2xl shadow-sm p-6 text-center">
                <item.icon className="w-8 h-8 text-accent mx-auto mb-3" aria-hidden />
                <p className="font-semibold tracking-tight text-2xl text-text-primary tabular-nums">{item.value ?? '–'}</p>
                <p className="text-text-secondary text-sm">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Locations */}
      {branches && branches.length > 0 && (
        <section className="pb-20 px-6">
          <div className="max-w-[1280px] mx-auto">
            <h2 className="font-semibold tracking-tight text-2xl text-text-primary mb-6">{t.whereToFindUs}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {branches.map((branch) => (
                <div key={branch.id} className="flex items-start gap-3 rounded-xl border border-border bg-white p-4">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-text-primary">{branch.name}</p>
                    <p className="text-sm text-text-secondary">{[branch.address, branch.city].filter(Boolean).join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/contact" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
              {t.contactUs} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      )}

      {/* Values */}
      <section className="py-20 px-6 bg-bg-secondary">
        <div className="max-w-[1280px] mx-auto text-center">
          <p className="text-accent text-sm font-semibold mb-3">{t.ourValues}</p>
          <h2 className="font-semibold tracking-tight text-3xl text-text-primary mb-12">{t.whatWeStandFor}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { title: t.reliability, desc: t.reliabilityDesc },
              { title: t.transparency, desc: t.transparencyDesc },
              { title: t.serviceValue, desc: t.serviceDesc },
            ].map(v => (
              <div key={v.title} className="p-8 border border-border rounded-xl">
                <h3 className="font-semibold text-text-primary text-xl mb-3">{v.title}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
