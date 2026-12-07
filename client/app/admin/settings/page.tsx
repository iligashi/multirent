'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import api from '@/lib/api';
import { Notice } from '@/components/app';
import { Save, Check } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';

/**
 * GET /admin/settings returns each value as the JSON text it is stored as, and PUT stores what it
 * is sent as JSON. Decoding here keeps a save from wrapping every text value in another layer of
 * quotes (the invoice parses them once, so the layers showed up there).
 */
function decodeSetting(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function settingText(value: unknown): string {
  const decoded = decodeSetting(value);
  return typeof decoded === 'string' ? decoded : '';
}

export default function AdminSettingsPage() {
  const { t } = useLanguageStore();
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  /** Minutes kept free after every booking of a car (ADR 13 in nexorarent-api); 0 to 1440. */
  const [turnaround, setTurnaround] = useState('0');
  /** Whether staff may upload scans of driver documents (ADR 15 in nexorarent-api); off by default. */
  const [scansEnabled, setScansEnabled] = useState(false);

  const [company, setCompany] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    whatsapp: '',
    working_hours_weekday: '',
    working_hours_weekend: '',
    facebook: '',
    instagram: '',
    tiktok: '',
    tagline: '',
    about: '',
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get('/admin/settings');
        setSettings(data.settings);
        const s = data.settings;
        setCompany({
          name: settingText(s.company_name),
          phone: settingText(s.company_phone),
          email: settingText(s.company_email),
          address: settingText(s.company_address),
          city: settingText(s.company_city),
          whatsapp: settingText(s.whatsapp),
          working_hours_weekday: settingText(s.working_hours_weekday),
          working_hours_weekend: settingText(s.working_hours_weekend),
          facebook: settingText(s.facebook),
          instagram: settingText(s.instagram),
          tiktok: settingText(s.tiktok),
          tagline: settingText(s.storefront_tagline),
          about: settingText(s.storefront_about),
        });
        setTurnaround(String(Number(decodeSetting(s.turnaround_minutes)) || 0));
        setScansEnabled(decodeSetting(s.document_scans_enabled) === true);
      } catch (err) {
        console.error('Failed to fetch settings:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setSaveError('');
    try {
      await api.put('/admin/settings', {
        company_name: company.name,
        company_phone: company.phone,
        company_email: company.email,
        company_address: company.address,
        company_city: company.city,
        whatsapp: company.whatsapp,
        working_hours_weekday: company.working_hours_weekday,
        working_hours_weekend: company.working_hours_weekend,
        facebook: company.facebook,
        instagram: company.instagram,
        tiktok: company.tiktok,
        storefront_tagline: company.tagline,
        storefront_about: company.about,
        // Sent as a number: the API refuses anything but a whole number of minutes.
        turnaround_minutes: turnaround.trim() === '' ? 0 : Number(turnaround),
        // A boolean: the API refuses "true" as text.
        document_scans_enabled: scansEnabled,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      const message = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
      setSaveError(message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full px-4 py-2.5 bg-white border border-line rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';
  const labelClass = 'block text-sm font-medium text-slate-700 mb-1.5';

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.settings}</h1>
        <div className="bg-white rounded-xl p-6 animate-pulse space-y-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-slate-100 rounded" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.settings}</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-50"
        >
          {saved ? <><Check className="w-4 h-4" /> {t.saved}</> : saving ? t.saving : <><Save className="w-4 h-4" /> {t.saveChanges}</>}
        </button>
      </div>

      {saveError && <Notice tone="danger">{saveError}</Notice>}

      {/* Bookings */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-5">{t.bookings}</h2>
        <div className="max-w-sm">
          <label htmlFor="turnaround-minutes" className={labelClass}>{t.turnaroundMinutes}</label>
          <input
            id="turnaround-minutes"
            type="number"
            min={0}
            max={1440}
            step={1}
            inputMode="numeric"
            className={inputClass}
            value={turnaround}
            onChange={e => setTurnaround(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-ink-muted">{t.turnaroundHint}</p>
        </div>
      </div>

      {/* Driver documents */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-5">{t.settingsDocumentsTitle}</h2>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={scansEnabled} onChange={e => setScansEnabled(e.target.checked)} />
          {t.settingsScansLabel}
        </label>
        <p className="mt-1.5 text-xs text-ink-muted">{t.settingsScansHint}</p>
      </div>

      {/* Company Info */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-5">{t.companyInfo}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className={labelClass}>{t.companyName}</label>
            <input className={inputClass} value={company.name} onChange={e => setCompany(c => ({ ...c, name: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.phone}</label>
            <input className={inputClass} value={company.phone} onChange={e => setCompany(c => ({ ...c, phone: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.email}</label>
            <input type="email" className={inputClass} value={company.email} onChange={e => setCompany(c => ({ ...c, email: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.whatsappNumber}</label>
            <input className={inputClass} value={company.whatsapp} onChange={e => setCompany(c => ({ ...c, whatsapp: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.address}</label>
            <input className={inputClass} value={company.address} onChange={e => setCompany(c => ({ ...c, address: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.city}</label>
            <input className={inputClass} value={company.city} onChange={e => setCompany(c => ({ ...c, city: e.target.value }))} />
          </div>
        </div>
      </div>

      {/* Storefront text: shown on the company's public site (home, about, footer). */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-1">{t.storefrontText}</h2>
        <p className="text-sm text-slate-500 mb-5">{t.storefrontTextHint}</p>
        <div className="space-y-5">
          <div>
            <label htmlFor="storefront-tagline" className={labelClass}>{t.storefrontTagline}</label>
            <input id="storefront-tagline" className={inputClass} maxLength={160} value={company.tagline} onChange={e => setCompany(c => ({ ...c, tagline: e.target.value }))} />
          </div>
          <div>
            <label htmlFor="storefront-about" className={labelClass}>{t.storefrontAbout}</label>
            <textarea id="storefront-about" rows={6} className={inputClass} maxLength={2000} value={company.about} onChange={e => setCompany(c => ({ ...c, about: e.target.value }))} />
            <p className="mt-1 text-xs text-slate-500 tabular-nums">{company.about.length}/2000</p>
          </div>
        </div>
      </div>

      {/* Working Hours */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-5">{t.workingHoursTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className={labelClass}>{t.weekdays}</label>
            <input className={inputClass} placeholder="08:00 - 20:00" value={company.working_hours_weekday} onChange={e => setCompany(c => ({ ...c, working_hours_weekday: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.weekends}</label>
            <input className={inputClass} placeholder="09:00 - 18:00" value={company.working_hours_weekend} onChange={e => setCompany(c => ({ ...c, working_hours_weekend: e.target.value }))} />
          </div>
        </div>
      </div>

      {/* Social Links */}
      <div className="bg-card rounded-xl border border-line shadow-sm p-6">
        <h2 className="text-base font-semibold text-ink mb-5">{t.socialMedia}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className={labelClass}>{t.facebookUrl}</label>
            <input className={inputClass} placeholder="https://facebook.com/..." value={company.facebook} onChange={e => setCompany(c => ({ ...c, facebook: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.instagramUrl}</label>
            <input className={inputClass} placeholder="https://instagram.com/..." value={company.instagram} onChange={e => setCompany(c => ({ ...c, instagram: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>{t.tiktokUrl}</label>
            <input className={inputClass} placeholder="https://tiktok.com/..." value={company.tiktok} onChange={e => setCompany(c => ({ ...c, tiktok: e.target.value }))} />
          </div>
        </div>
      </div>
    </div>
  );
}
