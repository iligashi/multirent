'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { formatPrice } from '@/lib/utils';
import DataTable from '@/components/admin/DataTable';
import { BulkBar, runBulk, useSelection, type BulkOutcome } from '@/components/admin/BulkActions';
import AdminBadge from '@/components/admin/AdminBadge';
import { Plus, Search } from 'lucide-react';
import type { Car } from '@/types';
import { useLanguageStore } from '@/stores/languageStore';

export default function AdminCarsPage() {
  const { t } = useLanguageStore();
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const fetchCars = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category', categoryFilter);
      params.set('limit', '100');
      // Staff limited to some branches see the cars based there; for everyone else it is every car.
      params.set('scope', 'mine');
      const { data } = await api.get(`/admin/cars?${params}`);
      setCars(data.cars);
    } catch (err) {
      console.error('Failed to fetch cars:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCars(); }, [search, categoryFilter]);

  const selection = useSelection(useMemo(() => cars.map(c => c.id), [cars]));
  const setAvailable = (isAvailable: boolean) => (ids: string[]) =>
    runBulk('/admin/cars/bulk/availability', ids, { is_available: isAvailable });
  const bulkActions = [
    { label: t.bulkMakeAvailable, run: setAvailable(true) },
    { label: t.bulkMakeUnavailable, run: setAvailable(false) },
  ];
  /** The cars done take the new availability; which one is told by the action, so it is read back. */
  const applyAvailability = (outcomes: BulkOutcome[]) => {
    if (outcomes.some(o => o.ok)) fetchCars();
  };

  const toggleAvailability = async (id: string) => {
    try {
      await api.patch(`/admin/cars/${id}/toggle`);
      setCars(prev => prev.map(c => c.id === id ? { ...c, is_available: !c.is_available } : c));
    } catch (err) {
      console.error('Failed to toggle:', err);
    }
  };

  const columns = [
    {
      key: 'image', label: t.image, className: 'w-16',
      render: (car: Car) => (
        <div className="w-14 h-10 rounded bg-slate-100 overflow-hidden">
          {car.image ? (
            <img src={car.image.startsWith('http') ? car.image : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '')}${car.image}`} alt={`${car.brand} ${car.model}`} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">{t.noImg}</div>
          )}
        </div>
      ),
    },
    {
      key: 'name', label: t.brandModel,
      render: (car: Car) => (
        <div>
          <p className="font-medium text-ink">{car.brand} {car.model}</p>
          <p className="text-xs text-ink-muted">{car.year} · {car.color}</p>
        </div>
      ),
    },
    {
      key: 'category', label: t.category,
      render: (car: Car) => <span className="capitalize text-sm">{car.category}</span>,
    },
    {
      key: 'price_per_day', label: t.priceDay,
      render: (car: Car) => <span className="font-semibold text-ink">{formatPrice(car.price_per_day)}</span>,
    },
    {
      key: 'status', label: t.status,
      render: (car: Car) => (
        <button onClick={(e) => { e.stopPropagation(); toggleAvailability(car.id); }}>
          <AdminBadge status={car.is_available ? 'active' : 'cancelled'} className="cursor-pointer" />
        </button>
      ),
    },
    {
      key: 'actions', label: t.actions,
      render: (car: Car) => (
        <Link href={`/admin/cars/${car.id}/edit`} onClick={e => e.stopPropagation()} className="text-primary hover:underline text-sm font-medium">
          {t.edit}
        </Link>
      ),
    },
  ];

  const categories = ['economy', 'compact', 'sedan', 'suv', 'luxury', 'van', 'sports'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.adminCarsLabel}</h1>
        <Link href="/admin/cars/new" className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-primary-hover transition-colors">
          <Plus className="w-4 h-4" /> {t.addNewCar}
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={t.searchCarsPlaceholder}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          className="px-4 py-2.5 bg-white border border-line rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">{t.allCategories}</option>
          {categories.map(c => <option key={c} value={c} className="capitalize">{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </select>
      </div>

      <BulkBar selection={selection} actions={bulkActions} onDone={applyAvailability} />

      <DataTable columns={columns} data={cars} loading={loading} emptyMessage={t.noCarsFound}
        selection={{ state: selection, rowId: (car) => car.id, rowLabel: (car) => t.bulkSelectRow.replace('{name}', `${car.brand} ${car.model}`) }} />
    </div>
  );
}
