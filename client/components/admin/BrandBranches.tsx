'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { Pencil, Store } from 'lucide-react';
import api from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { Button, Card, Notice, StatusBadge } from '@/components/app';
import { useLanguageStore } from '@/stores/languageStore';
import type { Branch, CompanyBrand } from '@/types';

/**
 * Which branches each storefront brand offers (ADR 16 in nexorarent-api). A brand with no branches
 * chosen offers all of them, new ones included. Hidden for staff who may not read settings.
 */
export default function BrandBranches({ branches, canManage }: { branches: Branch[]; canManage: boolean }) {
  const { t } = useLanguageStore();
  const [brands, setBrands] = useState<CompanyBrand[] | null>(null);
  const [editing, setEditing] = useState<CompanyBrand | null>(null);
  const [offersAll, setOffersAll] = useState(true);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.get<{ brands: CompanyBrand[] }>('/admin/brands')
      .then(({ data }) => {
        if (current) setBrands(data.brands);
      })
      .catch(() => {
        if (current) setBrands(null);
      });
    return () => {
      current = false;
    };
  }, []);

  if (!brands || brands.length === 0) return null;

  const nameOf = (id: string) => branches.find((b) => b.id === id)?.name ?? id;

  const open = (brand: CompanyBrand) => {
    setEditing(brand);
    setOffersAll(brand.branch_ids.length === 0);
    setChosen(new Set(brand.branch_ids));
    setError('');
  };

  const toggle = (id: string) =>
    setChosen((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    if (!offersAll && chosen.size === 0) {
      setError(t.brandNeedsBranch);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put<{ brand: CompanyBrand }>(`/admin/brands/${encodeURIComponent(editing.id)}/branches`, {
        branch_ids: offersAll ? [] : [...chosen],
      });
      setBrands((list) => list?.map((b) => (b.id === data.brand.id ? data.brand : b)) ?? null);
      setEditing(null);
    } catch (err) {
      const message = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
      setError(message || t.brandBranchesFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-6">
      <h2 className="mb-1 text-base font-semibold text-ink">{t.brandsTitle}</h2>
      <p className="mb-3 text-sm text-ink-muted">{t.brandsDescription}</p>
      <Card>
        <ul className="divide-y divide-line">
          {brands.map((brand) => (
            <li key={brand.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <Store className="h-4 w-4 text-ink-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink">{brand.name}</p>
                  {brand.status !== 'active' && <StatusBadge tone="neutral">{t.inactive}</StatusBadge>}
                </div>
                <p className="mt-0.5 text-sm text-ink-muted">
                  {brand.branch_ids.length === 0 ? t.brandAllBranches : brand.branch_ids.map(nameOf).join(', ')}
                </p>
              </div>
              {canManage && (
                <Button variant="ghost" size="sm" onClick={() => open(brand)} aria-label={`${t.brandEditBranches} ${brand.name}`}>
                  <Pencil className="h-4 w-4" aria-hidden /> {t.brandEditBranches}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing ? `${t.brandEditBranches}: ${editing.name}` : ''}>
        <form onSubmit={save} className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-line" checked={offersAll} onChange={(e) => setOffersAll(e.target.checked)} />
            <span>
              {t.brandOffersAll}
              <span className="block text-xs text-ink-muted">{t.brandOffersAllHint}</span>
            </span>
          </label>
          {!offersAll && (
            <fieldset className="space-y-2 rounded-lg border border-line p-3">
              {branches.map((branch) => (
                <label key={branch.id} className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" className="h-4 w-4 rounded border-line" checked={chosen.has(branch.id)} onChange={() => toggle(branch.id)} />
                  {branch.name}
                  {!branch.is_active && <span className="text-xs text-ink-muted">{t.branchClosedTag}</span>}
                </label>
              ))}
            </fieldset>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>{t.cancel}</Button>
            <Button type="submit" loading={saving}>{t.save}</Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
