'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Fuel, Cog, Users, Star, ArrowRight } from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import type { Car } from '@/types';

export const carImageSrc = (image: string | null | undefined) =>
  image
    ? (image.startsWith('http') ? image : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '')}${image}`)
    : 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&q=80';

export default function CarCard({ car }: { car: Car }) {
  const { t } = useLanguageStore();
  const rating = Number(car.avg_rating);

  return (
    <Link
      href={`/cars/${car.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-bg-tertiary">
        <Image
          src={carImageSrc(car.image)}
          alt={`${car.brand} ${car.model}`}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-text-primary shadow-sm">
          <span className={`h-2 w-2 rounded-full ${car.is_available ? 'bg-success' : 'bg-error'}`} aria-hidden />
          {car.is_available ? t.available : t.booked}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium capitalize text-text-secondary shadow-sm">
          {car.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-text-primary">{car.brand} {car.model}</h3>
            <p className="text-sm text-text-muted">{car.year}</p>
          </div>
          {car.review_count > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />
              <span className="font-medium text-text-primary">{rating.toFixed(1)}</span>
              <span className="text-xs text-text-muted">({car.review_count})</span>
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-bg-tertiary px-2.5 py-1 capitalize"><Fuel className="h-3.5 w-3.5" aria-hidden />{car.fuel}</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-bg-tertiary px-2.5 py-1 capitalize"><Cog className="h-3.5 w-3.5" aria-hidden />{car.transmission}</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-bg-tertiary px-2.5 py-1"><Users className="h-3.5 w-3.5" aria-hidden />{car.seats}</span>
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-border pt-4 mt-5">
          <p>
            <span className="text-xl font-semibold text-text-primary">{formatPrice(Number(car.price_per_day))}</span>
            <span className="text-sm text-text-muted"> {t.perDay}</span>
          </p>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
            {t.viewDetails}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
