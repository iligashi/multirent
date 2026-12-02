'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import QRCode from 'qrcode';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import type { StaffMfaStatus, User } from '@/types';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30';
const primaryButton =
  'rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50';
const secondaryButton =
  'rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';

const errorMessage = (err: unknown): string => {
  if (axios.isAxiosError<{ error?: string; errors?: { field: string; message: string }[] }>(err)) {
    const data = err.response?.data;
    if (data?.errors?.[0]) return data.errors[0].message;
    if (data?.error) return data.error;
  }
  return 'Request failed';
};

function RecoveryCodeList({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useLanguageStore();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(codes.join('\n'));
    setCopied(true);
  };

  return (
    <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <h3 className="font-semibold text-amber-900">{t.mfaRecoveryTitle}</h3>
      <p className="text-sm text-amber-900">{t.mfaRecoveryIntro}</p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm text-slate-900">
        {codes.map((code) => <li key={code} className="rounded bg-white px-2 py-1">{code}</li>)}
      </ul>
      <div className="flex gap-2">
        <button onClick={copy} className={secondaryButton}>
          {copied ? <Check className="mr-1 inline h-4 w-4" /> : <Copy className="mr-1 inline h-4 w-4" />}
          {copied ? t.mfaCopied : t.mfaCopy}
        </button>
        <button onClick={onDone} className={primaryButton}>{t.mfaDone}</button>
      </div>
    </div>
  );
}

/**
 * The signed-in staff user's two-factor sign-in (ADR 10 in nexorarent-api): set it up with an
 * authenticator app, replace the recovery codes, or turn it off. It belongs to the person, not to
 * a company, so it works for platform-only users and inside a support session alike.
 */
export default function SecurityPage() {
  const { t } = useLanguageStore();
  const setStaffSession = useAuthStore((state) => state.setStaffSession);
  const [status, setStatus] = useState<StaffMfaStatus | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [action, setAction] = useState<'codes' | 'disable' | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Bumped after every change, which loads the status again.
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const { data } = await api.get<StaffMfaStatus>('/auth/staff/mfa');
        setStatus(data);
      } catch (err) {
        setError(errorMessage(err));
      }
    };
    fetchStatus();
  }, [version]);

  const run = async (work: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  const startSetup = () => run(async () => {
    const { data } = await api.post<{ secret: string; otpauth_uri: string }>('/auth/staff/mfa/setup');
    setSetup({ secret: data.secret, qr: await QRCode.toDataURL(data.otpauth_uri, { margin: 1, width: 200 }) });
    setCode('');
  });

  const enable = () => run(async () => {
    const { data } = await api.post<{ recovery_codes: string[]; user: User; accessToken: string }>('/auth/staff/mfa/enable', { code: code.trim() });
    // This browser's session is now a two-factor one: use its new token from here on.
    setStaffSession(data.accessToken, data.user);
    setSetup(null);
    setCode('');
    setRecoveryCodes(data.recovery_codes);
    load();
  });

  const replaceCodes = () => run(async () => {
    const { data } = await api.post<{ recovery_codes: string[] }>('/auth/staff/mfa/recovery-codes', { code: code.trim() });
    setAction(null);
    setCode('');
    setRecoveryCodes(data.recovery_codes);
    load();
  });

  const disable = () => run(async () => {
    await api.post('/auth/staff/mfa/disable', { password, code: code.trim() });
    setAction(null);
    setCode('');
    setPassword('');
    load();
  });

  const openAction = (next: 'codes' | 'disable') => {
    setAction(action === next ? null : next);
    setCode('');
    setPassword('');
    setError('');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.mfaTitle}</h1>
        <p className="mt-1 text-sm text-slate-500">{t.mfaIntro}</p>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">{error}</p>}

      {recoveryCodes && <RecoveryCodeList codes={recoveryCodes} onDone={() => setRecoveryCodes(null)} />}

      {status && (
        <div className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <ShieldCheck className={`h-6 w-6 ${status.enabled ? 'text-green-600' : 'text-slate-400'}`} aria-hidden />
            <span className="font-medium text-slate-900">{t.mfaTitle}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.enabled ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
              {status.enabled ? t.mfaStatusOn : t.mfaStatusOff}
            </span>
          </div>

          {!status.available && <p className="text-sm text-amber-700">{t.mfaUnavailable}</p>}

          {status.enabled && !status.signed_in_with_mfa && <p className="text-sm text-amber-700">{t.mfaSessionNote}</p>}

          {status.available && !status.enabled && !setup && (
            <button onClick={startSetup} disabled={busy} className={primaryButton}>{t.mfaSetUp}</button>
          )}

          {setup && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">{t.mfaScanQr}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser */}
              <img src={setup.qr} alt="QR code" width={200} height={200} className="rounded border border-slate-100" />
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">{t.mfaSecretLabel}</p>
                <code className="break-all font-mono text-sm text-slate-900">{setup.secret.match(/.{1,4}/g)?.join(' ')}</code>
              </div>
              <label className="block space-y-1">
                <span className="text-sm font-medium text-slate-700">{t.mfaCodeLabel}</span>
                <input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" />
              </label>
              <button onClick={enable} disabled={busy || !code.trim()} className={primaryButton}>{t.mfaEnable}</button>
            </div>
          )}

          {status.enabled && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">{t.mfaRecoveryLeft.replace('{count}', String(status.recovery_codes_left))}</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => openAction('codes')} className={secondaryButton}>{t.mfaNewRecoveryCodes}</button>
                <button onClick={() => openAction('disable')} className={secondaryButton}>{t.mfaDisable}</button>
              </div>

              {action && (
                <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <p className="text-sm text-slate-700">{action === 'codes' ? t.mfaNewRecoveryHint : t.mfaDisableHint}</p>
                  {action === 'disable' && (
                    <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t.password} autoComplete="current-password" />
                  )}
                  <input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder={t.mfaCodeLabel} />
                  <button
                    onClick={action === 'codes' ? replaceCodes : disable}
                    disabled={busy || !code.trim() || (action === 'disable' && !password)}
                    className={primaryButton}
                  >
                    {action === 'codes' ? t.mfaNewRecoveryCodes : t.mfaDisable}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
