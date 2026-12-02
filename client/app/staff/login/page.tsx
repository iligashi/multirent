'use client';

import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { Mail, Lock, KeyRound } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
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
    <div className="px-6 min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-outfit font-bold text-3xl text-white mb-2">{mfaToken ? t.mfaCodeStepTitle : t.staffSignInTitle}</h1>
          <p className="text-text-secondary">{mfaToken ? t.mfaCodeStepSubtitle : t.staffSignInSubtitle}</p>
        </div>

        {mfaToken ? (
          <form onSubmit={handleCode} className="bg-bg-secondary border border-border rounded-xl p-6 space-y-5">
            {error && <p className="text-error text-sm bg-error/10 px-4 py-2 rounded">{error}</p>}
            <Input
              label={useRecovery ? t.mfaRecoveryCodeLabel : t.mfaCodeLabel}
              icon={KeyRound}
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder={useRecovery ? 'xxxxx-xxxxx' : '123456'}
              inputMode={useRecovery ? 'text' : 'numeric'}
              autoComplete="one-time-code"
              autoFocus
            />
            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!code.trim()}>{t.mfaVerify}</Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={back} className="text-text-secondary hover:text-white">{t.mfaBack}</button>
              <button type="button" onClick={() => { setUseRecovery(!useRecovery); setCode(''); setError(''); }} className="text-accent hover:underline">
                {useRecovery ? t.mfaUseApp : t.mfaUseRecovery}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="bg-bg-secondary border border-border rounded-xl p-6 space-y-5">
            {error && <p className="text-error text-sm bg-error/10 px-4 py-2 rounded">{error}</p>}
            <Input label={t.email} type="email" icon={Mail} value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" />
            <Input label={t.password} type="password" icon={Lock} value={password} onChange={e => setPassword(e.target.value)} placeholder={t.yourPassword} />
            <Button type="submit" size="lg" className="w-full" loading={loading}>{t.signIn}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
