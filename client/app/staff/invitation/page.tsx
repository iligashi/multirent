'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import api from '@/lib/api';
import { Button, Field, Notice, controlClass } from '@/components/app';
import AuthFrame from '@/components/app/AuthFrame';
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
    <AuthFrame title={t.acceptInvitationTitle} subtitle={!joined && token ? t.acceptInvitationSubtitle : undefined}>
      {joined ? (
        <div className="space-y-4 text-center">
          <Notice tone="success">{t.invitationAccepted.replace('{company}', joined)}</Notice>
          <Link href="/staff/login" className="inline-block text-sm font-medium text-primary hover:underline">{t.signIn}</Link>
        </div>
      ) : token === null ? (
        <p className="text-center text-sm text-ink-muted">{t.invitationMissing}</p>
      ) : token ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="grid grid-cols-2 gap-4">
            <Field label={t.firstName}>
              {(props) => <input {...props} className={controlClass} value={firstName} maxLength={100} autoComplete="given-name" onChange={(e) => setFirstName(e.target.value)} />}
            </Field>
            <Field label={t.lastName}>
              {(props) => <input {...props} className={controlClass} value={lastName} maxLength={100} autoComplete="family-name" onChange={(e) => setLastName(e.target.value)} />}
            </Field>
          </div>
          <Field label={t.password} hint={t.passwordMinTwelve}>
            {(props) => (
              <input
                {...props}
                type="password"
                className={controlClass}
                value={password}
                required
                maxLength={72}
                autoComplete="new-password"
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" className="w-full" loading={loading}>{t.acceptInvitation}</Button>
        </form>
      ) : null}
    </AuthFrame>
  );
}
