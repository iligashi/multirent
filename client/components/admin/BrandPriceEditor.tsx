'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import api from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import {
  Button, Card, CardHeader, EmptyState, ErrorState, LoadingState, Notice, StatusBadge, controlClass,
} from '@/components/app';
import type { BrandCarPrice, CarBrandPrices } from '@/types';

interface ApiError {
  error?: string;
}

const errorOf = (err: unknown, fallback: string): string =>
  (axios.isAxiosError<ApiError>(err) && err.response?.data?.error) || fallback;

const text = (value: number | null) => (value === null ? '' : String(value));

/** A price input as the API wants it: a positive number, or null when left empty. */
const parsePrice = (value: string): number | null | 'invalid' => {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) && number > 0 ? number : 'invalid';
};

/**
 * Each brand of the company can sell this car at its own day and week price (ADR 11 in
 * nexorarent-api). A brand without its own price sells at the car's prices. The API checks
 * pricing.manage on every save; this card only shows the result.
 */
export default function BrandPriceEditor({ carId }: { carId: string }) {
  const { t } = useLanguageStore();
  const [prices, setPrices] = useState<CarBrandPrices | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const fetchPrices = async () => {
      try {
        const { data } = await api.get<CarBrandPrices>(`/admin/pricing/cars/${encodeURIComponent(carId)}/brands`);
        if (!current) return;
        setPrices(data);
        setLoadError('');
      } catch (err) {
        if (current) setLoadError(errorOf(err, t.brandPricesLoadFailed));
      } finally {
        if (current) setLoading(false);
      }
    };
    fetchPrices();
    return () => {
      current = false;
    };
  }, [carId, version, t.brandPricesLoadFailed]);

  return (
    <Card>
      <CardHeader title={t.brandPricesTitle} description={t.brandPricesIntro} />
      {loading ? (
        <LoadingState className="py-8" />
      ) : loadError ? (
        <div className="p-5"><ErrorState title={loadError} /></div>
      ) : !prices || prices.brands.length === 0 ? (
        <EmptyState title={t.brandPricesEmpty} />
      ) : (
        <ul className="divide-y divide-line">
          {prices.brands.map((brand) => (
            <BrandRow
              key={brand.brand_id}
              carId={carId}
              brand={brand}
              carDay={prices.car.price_per_day}
              carWeek={prices.car.price_per_week}
              onSaved={() => setVersion((v) => v + 1)}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function BrandRow({
  carId, brand, carDay, carWeek, onSaved,
}: {
  carId: string;
  brand: BrandCarPrice;
  carDay: number;
  carWeek: number | null;
  onSaved: () => void;
}) {
  const { t } = useLanguageStore();
  const [day, setDay] = useState(text(brand.price_per_day));
  const [week, setWeek] = useState(text(brand.price_per_week));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const hasOwn = brand.price_per_day !== null;
  const path = `/admin/pricing/cars/${encodeURIComponent(carId)}/brands/${encodeURIComponent(brand.brand_id)}`;
  const dayValue = parsePrice(day);
  const weekValue = parsePrice(week);
  const valid = dayValue !== null && dayValue !== 'invalid' && weekValue !== 'invalid';
  const changed = day !== text(brand.price_per_day) || week !== text(brand.price_per_week);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setSaving(true);
    setError('');
    setSaved('');
    try {
      await action();
      setSaved(message);
      onSaved();
    } catch (err) {
      setError(errorOf(err, t.brandPricesSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    run(() => api.put(path, { price_per_day: dayValue, price_per_week: weekValue }), t.brandPricesSaved);
  };

  const clear = () => {
    setDay('');
    setWeek('');
    run(() => api.delete(path), t.brandPricesCleared);
  };

  const carPrices = t.brandPricesCarPrice
    .replace('{day}', String(carDay))
    .replace('{week}', carWeek === null ? '—' : String(carWeek));

  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-ink">{brand.brand_name}</p>
        {brand.brand_status !== 'active' && <StatusBadge tone="neutral">{t.brandPricesInactive}</StatusBadge>}
        <StatusBadge tone={hasOwn ? 'info' : 'neutral'}>{hasOwn ? t.brandPricesOwn : t.brandPricesUsesCar}</StatusBadge>
        {brand.updated_at && (
          <span className="text-xs text-ink-muted">{t.brandPricesUpdated.replace('{date}', formatDate(brand.updated_at))}</span>
        )}
      </div>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="space-y-1.5 text-sm">
          <span className="block font-medium text-ink">{t.brandPricesDay}</span>
          <input
            inputMode="decimal" value={day} onChange={(e) => setDay(e.target.value)}
            placeholder={String(carDay)} className={controlClass} aria-invalid={dayValue === 'invalid' || undefined}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="block font-medium text-ink">{t.brandPricesWeek}</span>
          <input
            inputMode="decimal" value={week} onChange={(e) => setWeek(e.target.value)}
            placeholder={t.brandPricesWeekNone} className={controlClass} aria-invalid={weekValue === 'invalid' || undefined}
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" size="md" loading={saving} disabled={!valid || !changed}>{t.brandPricesSave}</Button>
          {hasOwn && (
            <Button type="button" variant="secondary" size="md" disabled={saving} onClick={clear}>{t.brandPricesClear}</Button>
          )}
        </div>
      </form>
      <p className="text-xs text-ink-muted">{carPrices}</p>
      {error && <Notice tone="danger">{error}</Notice>}
      {saved && <Notice tone="success">{saved}</Notice>}
    </li>
  );
}
