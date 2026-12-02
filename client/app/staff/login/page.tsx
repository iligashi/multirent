'use client';

import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { Button, Field, Notice, controlClass } from '@/components/app';
import AuthFrame from '@/components/app/AuthFrame';
import { useLanguageStore } from '@/stores/languageStore';

const apiError = (err: unknown, fallback: string) =>
  (axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined) || fallback;

/**
 * Sign-in for a company's staff, separate from the store's customer sign-in. A user with
 * two-factor sign-in on gets a second step for the code (ADR 10 in nexorarent-api).
 */
export default function StaffLoginPage() {
  const { t } = useLanguageStore();
  const router = useRouter();
  const { staffLogin, staffLoginMfa } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const challenge = await staffLogin(email, password);
      if (challenge) {
        setMfaToken(challenge.mfaToken);
        setPassword('');
      } else {
        router.push('/admin');
      }
    } catch (err: unknown) {
      setError(apiError(err, 'Login failed'));
    }
    setLoading(false);
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError('');
    setLoading(true);
    try {
      await staffLoginMfa(mfaToken, useRecovery ? { recovery_code: code.trim() } : { code: code.trim() });
      router.push('/admin');
    } catch (err: unknown) {
      // An expired or used-up step starts over at the password.
      if (axios.isAxiosError<{ code?: string }>(err) && err.response?.data?.code === 'mfa_expired') {
        setMfaToken(null);
        setCode('');
      }
      setError(apiError(err, 'Login failed'));
    }
    setLoading(false);
  };

  const back = () => {
    setMfaToken(null);
    setCode('');
    setError('');
  };

  return (
    <AuthFrame title={mfaToken ? t.mfaCodeStepTitle : t.staffSignInTitle} subtitle={mfaToken ? t.mfaCodeStepSubtitle : t.staffSignInSubtitle}>
      {mfaToken ? (
        <form onSubmit={handleCode} className="space-y-5">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={useRecovery ? t.mfaRecoveryCodeLabel : t.mfaCodeLabel}>
            {(props) => (
              <input
                {...props}
                className={`${controlClass} text-center font-mono text-lg tracking-[0.3em]`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={useRecovery ? 'xxxxx-xxxxx' : '123456'}
                inputMode={useRecovery ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                autoFocus
              />
            )}
          </Field>
          <Button type="submit" className="w-full" loading={loading} disabled={!code.trim()}>{t.mfaVerify}</Button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={back} className="text-ink-muted hover:text-ink">{t.mfaBack}</button>
            <button type="button" onClick={() => { setUseRecovery(!useRecovery); setCode(''); setError(''); }} className="font-medium text-primary hover:underline">
              {useRecovery ? t.mfaUseApp : t.mfaUseRecovery}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={t.email}>
            {(props) => (
              <input {...props} type="email" className={controlClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="username" required />
            )}
          </Field>
          <Field label={t.password}>
            {(props) => (
              <input {...props} type="password" className={controlClass} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t.yourPassword} autoComplete="current-password" required />
            )}
          </Field>
          <Button type="submit" className="w-full" loading={loading}>{t.signIn}</Button>
        </form>
      )}
    </AuthFrame>
  );
}
