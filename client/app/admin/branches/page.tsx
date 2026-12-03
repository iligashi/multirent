'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { MapPin, Pencil, Plus } from 'lucide-react';
import api from '@/lib/api';
import Modal from '@/components/ui/Modal';
import {
  Button, Card, EmptyState, ErrorState, Field, LoadingState, Notice, PageHeader, StatusBadge, controlClass,
} from '@/components/app';
import { useLanguageStore } from '@/stores/languageStore';
import { useStaffAccessStore } from '@/stores/staffAccessStore';
import type { Branch } from '@/types';
import BrandBranches from '@/components/admin/BrandBranches';

/** The form's text, as typed: coordinates stay strings until they are sent. */
interface BranchForm {
  name: string;
  address: string;
  city: string;
  lat: string;
  lng: string;
  is_active: boolean;
}

const emptyForm: BranchForm = { name: '', address: '', city: '', lat: '', lng: '', is_active: true };

function formOf(branch: Branch): BranchForm {
  return {
    name: branch.name,
    address: branch.address ?? '',
    city: branch.city ?? '',
    lat: branch.lat == null ? '' : String(branch.lat),
    lng: branch.lng == null ? '' : String(branch.lng),
    is_active: branch.is_active,
  };
}

/** The whole branch, as PUT replaces it (ADR 14 in nexorarent-api). Blank coordinates are none. */
function bodyOf(form: BranchForm) {
  const coordinate = (text: string) => (text.trim() === '' ? null : Number(text));
  return {
    name: form.name.trim(),
    address: form.address.trim() || null,
    city: form.city.trim() || null,
    lat: coordinate(form.lat),
    lng: coordinate(form.lng),
    is_active: form.is_active,
  };
}

function apiError(err: unknown): string | undefined {
  return axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
}

export default function AdminBranchesPage() {
  const { t } = useLanguageStore();
  const role = useStaffAccessStore((s) => s.companies.find((c) => c.id === s.companyId)?.role);
  // The API decides (settings.manage); this only hides buttons that would be refused.
  const canManage = role === 'owner' || role === 'manager';

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState<Branch | 'new' | null>(null);
  const [form, setForm] = useState<BranchForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [listError, setListError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/branches');
      setBranches(data.branches);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const retry = () => {
    setLoading(true);
    load();
  };

  const open = (branch: Branch | 'new') => {
    setEditing(branch);
    setForm(branch === 'new' ? emptyForm : formOf(branch));
    setError('');
  };

  const replace = (saved: Branch) =>
    setBranches((list) =>
      [...list.filter((b) => b.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      const { data } = editing === 'new'
        ? await api.post('/admin/branches', bodyOf(form))
        : await api.put(`/admin/branches/${editing.id}`, bodyOf(form));
      replace(data.branch);
      setEditing(null);
    } catch (err) {
      setError(apiError(err) || t.branchSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  /** Close or reopen, keeping every other field as it is. */
  const toggle = async (branch: Branch) => {
    setTogglingId(branch.id);
    setListError('');
    try {
      const { data } = await api.put(`/admin/branches/${branch.id}`, bodyOf({ ...formOf(branch), is_active: !branch.is_active }));
      replace(data.branch);
    } catch (err) {
      setListError(apiError(err) || t.branchSaveFailed);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.adminBranchesLabel}
        description={t.branchesDescription}
        actions={canManage && (
          <Button onClick={() => open('new')}>
            <Plus className="h-4 w-4" aria-hidden /> {t.addBranch}
          </Button>
        )}
      />

      {listError && <Notice tone="danger" className="mb-4">{listError}</Notice>}

      <Card>
        {loading ? (
          <LoadingState />
        ) : loadFailed ? (
          <ErrorState title={t.branchesLoadFailed} action={<Button variant="secondary" onClick={retry}>{t.tryAgain}</Button>} />
        ) : branches.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title={t.noBranchesTitle}
            description={t.noBranchesDescription}
            action={canManage && <Button onClick={() => open('new')}><Plus className="h-4 w-4" aria-hidden /> {t.addBranch}</Button>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {branches.map((branch) => (
              <li key={branch.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{branch.name}</p>
                    <StatusBadge tone={branch.is_active ? 'success' : 'neutral'}>
                      {branch.is_active ? t.active : t.inactive}
                    </StatusBadge>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-ink-muted">
                    {[branch.address, branch.city].filter(Boolean).join(', ') || '—'}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" loading={togglingId === branch.id} onClick={() => toggle(branch)}
                      aria-label={`${branch.is_active ? t.closeBranch : t.reopenBranch} ${branch.name}`}>
                      {branch.is_active ? t.closeBranch : t.reopenBranch}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => open(branch)} aria-label={`${t.edit} ${branch.name}`}>
                      <Pencil className="h-4 w-4" aria-hidden /> {t.edit}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {!loading && !loadFailed && <BrandBranches branches={branches} canManage={canManage} />}

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t.addBranch : t.editBranch}>
        <form onSubmit={save} className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={t.branchName}>
            {(props) => (
              <input {...props} required maxLength={200} className={controlClass} value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            )}
          </Field>
          <Field label={t.address}>
            {(props) => (
              <input {...props} className={controlClass} value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            )}
          </Field>
          <Field label={t.city}>
            {(props) => (
              <input {...props} maxLength={100} className={controlClass} value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t.latitude} hint={t.coordinatesHint}>
              {(props) => (
                <input {...props} type="number" step="any" min={-90} max={90} inputMode="decimal" className={controlClass}
                  value={form.lat} onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))} />
              )}
            </Field>
            <Field label={t.longitude}>
              {(props) => (
                <input {...props} type="number" step="any" min={-180} max={180} inputMode="decimal" className={controlClass}
                  value={form.lng} onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))} />
              )}
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" className="h-4 w-4 rounded border-line" checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
            {t.branchOpen}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>{t.cancel}</Button>
            <Button type="submit" loading={saving}>{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
