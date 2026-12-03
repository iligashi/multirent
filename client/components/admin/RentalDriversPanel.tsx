'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { IdCard, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import { Button, Notice, StatusBadge, controlClass } from '@/components/app';
import type { RentalDriver, RentalDriverList } from '@/types';
import DriverScans from './DriverScans';

interface ApiError {
  error?: string;
  code?: string;
}

type Translations = ReturnType<typeof useLanguageStore.getState>['t'];

/** A pick-up check code from the API, in the reader's language. */
export function driverProblemLabel(t: Translations, code: string): string {
  const labels: Record<string, string> = {
    no_primary_driver: t.driverProblemNoPrimary,
    under_minimum_age: t.driverProblemUnderAge,
    licence_too_recent: t.driverProblemLicenceRecent,
    licence_category_missing: t.driverProblemCategory,
    licence_expires_before_return: t.driverProblemLicenceExpires,
    id_document_expires_before_return: t.driverProblemIdExpires,
    documents_removed: t.driverProblemRemoved,
  };
  return labels[code] ?? code;
}

/** The codes in a 409 "Drivers are not cleared for pick-up: a, b" from the status route. */
export function pickupRefusalCodes(message: string): string[] | null {
  const prefix = 'Drivers are not cleared for pick-up: ';
  return message.startsWith(prefix) ? message.slice(prefix.length).split(', ') : null;
}

interface Form {
  is_primary: boolean;
  full_name: string;
  date_of_birth: string;
  licence_number: string;
  licence_country: string;
  licence_categories: string;
  licence_issued_on: string;
  licence_expires_on: string;
  id_document_type: 'kosovo_id' | 'passport';
  id_document_number: string;
  id_document_expires_on: string;
}

const emptyForm = (isPrimary: boolean): Form => ({
  is_primary: isPrimary,
  full_name: '',
  date_of_birth: '',
  licence_number: '',
  licence_country: 'XK',
  licence_categories: 'B',
  licence_issued_on: '',
  licence_expires_on: '',
  id_document_type: 'kosovo_id',
  id_document_number: '',
  id_document_expires_on: '',
});

const formOf = (driver: RentalDriver): Form => ({
  is_primary: driver.is_primary,
  full_name: driver.full_name ?? '',
  date_of_birth: driver.date_of_birth ?? '',
  licence_number: driver.licence_number ?? '',
  licence_country: driver.licence_country ?? 'XK',
  licence_categories: driver.licence_categories ?? 'B',
  licence_issued_on: driver.licence_issued_on ?? '',
  licence_expires_on: driver.licence_expires_on ?? '',
  id_document_type: driver.id_document_type ?? 'kosovo_id',
  id_document_number: driver.id_document_number ?? '',
  id_document_expires_on: driver.id_document_expires_on ?? '',
});

/**
 * The drivers of a rental, their licence and identity documents and the pick-up check (ADR 12 in
 * nexorarent-api). Only owners and administrators can see this; every view is audited by the API.
 */
export default function RentalDriversPanel({ reservationId, version }: { reservationId: string; version: number }) {
  const { t } = useLanguageStore();
  const [data, setData] = useState<RentalDriverList | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let current = true;
    const fetchDrivers = async () => {
      try {
        const { data: list } = await api.get<RentalDriverList>(`/admin/reservations/${encodeURIComponent(reservationId)}/drivers`);
        if (!current) return;
        setData(list);
        setForbidden(false);
        setLoadError('');
      } catch (err) {
        if (!current) return;
        if (axios.isAxiosError(err) && err.response?.status === 403) setForbidden(true);
        else setLoadError(t.driversLoadFailed);
      }
    };
    fetchDrivers();
    return () => {
      current = false;
    };
  }, [reservationId, version, reload, t.driversLoadFailed]);

  const base = `/admin/reservations/${encodeURIComponent(reservationId)}/drivers`;
  const closed = data ? ['completed', 'cancelled', 'rejected', 'expired'].includes(data.reservation_status) : false;

  const run = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError('');
    try {
      await action();
      setEditing(null);
      setReload((n) => n + 1);
    } catch (err) {
      const body = axios.isAxiosError<ApiError>(err) ? err.response?.data : undefined;
      setError(body?.error ?? t.driversSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const body = { ...editing.form, full_name: editing.form.full_name.trim() };
    run(() => (editing.id ? api.put(`${base}/${editing.id}`, body) : api.post(base, body)));
  };

  const remove = (driver: RentalDriver) => {
    if (!window.confirm(t.driversRemoveConfirm.replace('{name}', driver.full_name ?? t.driversRemovedName))) return;
    run(() => api.delete(`${base}/${driver.id}`));
  };

  const hold = (driver: RentalDriver) =>
    run(() => api.put(`${base}/${driver.id}/retention-hold`, { retention_hold: !driver.retention_hold }));

  if (forbidden) {
    return (
      <section className="border-t border-line pt-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><IdCard className="h-4 w-4" /> {t.driversTitle}</h3>
        <p className="flex items-center gap-2 text-xs text-ink-muted"><Lock className="h-3.5 w-3.5" /> {t.driversNoAccess}</p>
      </section>
    );
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setEditing((current) => (current ? { ...current, form: { ...current.form, [key]: value } } : current));

  const field = (key: keyof Form, label: string, type: 'text' | 'date' = 'text', extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="space-y-1 text-xs">
      <span className="block font-medium text-ink">{label}</span>
      <input
        type={type}
        required
        value={String(editing?.form[key] ?? '')}
        onChange={(e) => set(key, e.target.value as never)}
        className={controlClass}
        {...extra}
      />
    </label>
  );

  return (
    <section className="border-t border-line pt-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-medium text-slate-700"><IdCard className="h-4 w-4" /> {t.driversTitle}</h3>
        {data && !closed && !editing && (
          <Button size="sm" variant="secondary" onClick={() => setEditing({ id: null, form: emptyForm(!data.drivers.some((d) => d.is_primary)) })}>
            <Plus className="h-3.5 w-3.5" /> {t.driversAdd}
          </Button>
        )}
      </div>

      {loadError && <Notice tone="danger">{loadError}</Notice>}

      {data && (
        <>
          {!closed && (
            data.ready_for_pickup ? (
              <Notice tone="success" className="mb-3">{t.driversReady}</Notice>
            ) : (
              <Notice tone="warning" className="mb-3">
                {t.driversNotReady}
                <ul className="mt-1 list-disc pl-5">
                  {data.pickup_problems.map((code) => <li key={code}>{driverProblemLabel(t, code)}</li>)}
                </ul>
              </Notice>
            )
          )}

          {data.drivers.length === 0 && !editing && <p className="text-xs text-ink-muted">{t.driversEmpty}</p>}

          <ul className="space-y-2">
            {data.drivers.map((driver) => (
              <li key={driver.id} className="rounded-lg border border-line p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">{driver.full_name ?? t.driversRemovedName}</span>
                  <StatusBadge tone={driver.is_primary ? 'info' : 'neutral'}>{driver.is_primary ? t.driversPrimary : t.driversAdditional}</StatusBadge>
                  <StatusBadge tone={driver.check_result === 'passed' ? 'success' : 'danger'}>
                    {driver.check_result === 'passed' ? t.driversPassed : t.driversFailed}
                  </StatusBadge>
                  {driver.retention_hold && <StatusBadge tone="warning">{t.driversHeld}</StatusBadge>}
                </div>
                {driver.purged_at ? (
                  <p className="mt-1 text-ink-muted">{t.driversPurged.replace('{date}', formatDate(driver.purged_at))}</p>
                ) : (
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-ink-muted">
                    <dt>{t.driversBorn}</dt><dd className="text-ink">{driver.date_of_birth && formatDate(driver.date_of_birth)}</dd>
                    <dt>{t.driversLicence}</dt>
                    <dd className="text-ink">{driver.licence_number} · {driver.licence_country} · {driver.licence_categories}</dd>
                    <dt>{t.driversLicenceValid}</dt>
                    <dd className="text-ink">
                      {driver.licence_issued_on && formatDate(driver.licence_issued_on)} – {driver.licence_expires_on && formatDate(driver.licence_expires_on)}
                    </dd>
                    <dt>{driver.id_document_type === 'passport' ? t.driversPassport : t.driversIdCard}</dt>
                    <dd className="text-ink">
                      {driver.id_document_number} · {t.driversUntil} {driver.id_document_expires_on && formatDate(driver.id_document_expires_on)}
                    </dd>
                  </dl>
                )}
                {driver.check_failures.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-danger">
                    {driver.check_failures.map((code) => <li key={code}>{driverProblemLabel(t, code)}</li>)}
                  </ul>
                )}
                <p className="mt-2 text-ink-muted">
                  {t.driversCheckedBy
                    .replace('{who}', driver.checked_by_email ?? '—')
                    .replace('{date}', formatDate(driver.checked_at))}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {!driver.purged_at && !closed && (
                    <button type="button" onClick={() => setEditing({ id: driver.id, form: formOf(driver) })} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                      <Pencil className="h-3 w-3" /> {t.edit}
                    </button>
                  )}
                  {!closed && (
                    <button type="button" onClick={() => remove(driver)} className="inline-flex items-center gap-1 font-medium text-danger hover:underline">
                      <Trash2 className="h-3 w-3" /> {t.driversRemove}
                    </button>
                  )}
                  {!driver.purged_at && (
                    <button type="button" onClick={() => hold(driver)} className="font-medium text-ink-muted hover:underline" title={t.driversHoldHint}>
                      {driver.retention_hold ? t.driversRelease : t.driversHold}
                    </button>
                  )}
                </div>
                {!driver.purged_at && <DriverScans base={`${base}/${encodeURIComponent(driver.id)}`} closed={closed} />}
              </li>
            ))}
          </ul>

          {editing && (
            <form onSubmit={save} className="mt-3 space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink">{editing.id ? t.driversEdit : t.driversAdd}</p>
                <button type="button" onClick={() => setEditing(null)} className="rounded p-1 text-ink-muted hover:bg-slate-100" aria-label={t.cancel}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={editing.form.is_primary} onChange={(e) => set('is_primary', e.target.checked)} />
                {t.driversPrimaryLabel}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                {field('full_name', t.driversFullName, 'text', { maxLength: 200, autoComplete: 'off' })}
                {field('date_of_birth', t.driversBorn, 'date')}
                {field('licence_number', t.driversLicenceNumber, 'text', { maxLength: 50, autoComplete: 'off' })}
                {field('licence_country', t.driversLicenceCountry, 'text', { maxLength: 2, pattern: '[A-Za-z]{2}' })}
                {field('licence_categories', t.driversLicenceCategories, 'text', { maxLength: 50 })}
                {field('licence_issued_on', t.driversLicenceIssued, 'date')}
                {field('licence_expires_on', t.driversLicenceExpires, 'date')}
                <label className="space-y-1 text-xs">
                  <span className="block font-medium text-ink">{t.driversIdType}</span>
                  <select value={editing.form.id_document_type} onChange={(e) => set('id_document_type', e.target.value as Form['id_document_type'])} className={controlClass}>
                    <option value="kosovo_id">{t.driversIdCard}</option>
                    <option value="passport">{t.driversPassport}</option>
                  </select>
                </label>
                {field('id_document_number', t.driversIdNumber, 'text', { maxLength: 50, autoComplete: 'off' })}
                {field('id_document_expires_on', t.driversIdExpires, 'date')}
              </div>
              {error && <Notice tone="danger">{error}</Notice>}
              <div className="flex gap-2">
                <Button type="submit" size="sm" loading={saving}>{t.driversSaveCheck}</Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(null)}>{t.cancel}</Button>
              </div>
            </form>
          )}
          {!editing && error && <Notice tone="danger" className="mt-2">{error}</Notice>}
        </>
      )}
    </section>
  );
}
