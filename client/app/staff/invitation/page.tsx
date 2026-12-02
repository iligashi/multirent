'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { Lock, User } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useLanguageStore } from '@/stores/languageStore';

/**
 * Accepting an owner invitation from the platform (ADR 9 in nexorarent-api). The token is in the
 * link's fragment (#token=…), which the browser never sends to a server; it is read here, removed
 * from the address bar, and sent once in the request body.
 */
export default function AcceptInvitationPage() {
  const { t } = useLanguageStore();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const tokenRead = useRef(false);

  useEffect(() => {
    // Once only: the fragment is cleared below, and a second run (React's development check
    // runs effects twice) would otherwise find it empty.
    if (tokenRead.current) return;
    tokenRead.current = true;
    const value = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Out of the address bar and history once read.
    window.history.replaceState(null, '', window.location.pathname);
    // Reading the fragment needs the browser, so this cannot be the state's initial value.
    setToken(value || null);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ tenant: { name: string } }>('/auth/staff/invitations/accept', {
        token,
        password,
        ...(firstName.trim() ? { first_name: firstName } : {}),
        ...(lastName.trim() ? { last_name: lastName } : {}),
      });
      setJoined(data.tenant.name);
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
      setError(message || 'Request failed');
    }
    setLoading(false);
  };

  return (
    <div className="px-6 min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-outfit font-bold text-3xl text-white mb-2">{t.acceptInvitationTitle}</h1>
          {!joined && token && <p className="text-text-secondary">{t.acceptInvitationSubtitle}</p>}
        </div>

        {joined ? (
          <div className="bg-bg-secondary border border-border rounded-xl p-6 space-y-5 text-center">
            <p className="text-text-primary">{t.invitationAccepted.replace('{company}', joined)}</p>
            <Link href="/staff/login" className="inline-block text-accent font-medium hover:underline">{t.signIn}</Link>
          </div>
        ) : token === null ? (
          <p className="bg-bg-secondary border border-border rounded-xl p-6 text-center text-text-secondary">{t.invitationMissing}</p>
        ) : token ? (
          <form onSubmit={handleSubmit} className="bg-bg-secondary border border-border rounded-xl p-6 space-y-5">
            {error && <p className="text-error text-sm bg-error/10 px-4 py-2 rounded">{error}</p>}
            <div className="grid grid-cols-2 gap-4">
              <Input label={t.firstName} icon={User} value={firstName} maxLength={100} onChange={(e) => setFirstName(e.target.value)} />
              <Input label={t.lastName} value={lastName} maxLength={100} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <Input
              label={t.password}
              type="password"
              icon={Lock}
              value={password}
              required
              maxLength={72}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.passwordMinTwelve}
            />
            <Button type="submit" size="lg" className="w-full" loading={loading}>{t.acceptInvitation}</Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
