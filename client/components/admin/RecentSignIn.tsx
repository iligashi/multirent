'use client';

import { useCallback, useRef, useState } from 'react';
import axios from 'axios';
import api, { setAccessToken } from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { Button, Field, Notice, controlClass } from '@/components/app';
import { useLanguageStore } from '@/stores/languageStore';

/** Thrown by {@link useRecentSignIn}'s guard when the person closes the password prompt. */
export class RecentSignInCancelled extends Error {
  constructor() {
    super('Recent sign-in cancelled');
    this.name = 'RecentSignInCancelled';
  }
}

const errorCode = (err: unknown) =>
  axios.isAxiosError<{ code?: string }>(err) ? err.response?.data?.code : undefined;

type Waiter = { resolve: () => void; reject: (reason: unknown) => void };

/**
 * Sensitive actions need a sign-in from the last few minutes (ADR 19 in nexorarent-api). `guard`
 * runs a request; when the API answers `recent_sign_in_required`, it asks for the password (and
 * the two-factor code when the API wants it), renews the access token and sends the request once
 * more. Requests refused while the prompt is open wait for the same answer. Closing the prompt
 * rejects them with {@link RecentSignInCancelled}. Render `dialog` once.
 */
export function useRecentSignIn() {
  const { t } = useLanguageStore();
  const [open, setOpen] = useState(false);
  // Every request waiting for the prompt: all are retried, or all cancelled, together.
  const waiters = useRef<Waiter[]>([]);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const guard = useCallback(async <T,>(request: () => Promise<T>): Promise<T> => {
    try {
      return await request();
    } catch (err) {
      if (errorCode(err) !== 'recent_sign_in_required') throw err;
      await new Promise<void>((resolve, reject) => {
        if (waiters.current.length === 0) {
          setPassword('');
          setCode('');
          setNeedsCode(false);
          setError('');
        }
        waiters.current.push({ resolve, reject });
        setOpen(true);
      });
      return request();
    }
  }, []);

  /** Settles every waiting request at once and closes the prompt. */
  const settle = (settleOne: (waiter: Waiter) => void) => {
    const waiting = waiters.current;
    waiters.current = [];
    setOpen(false);
    setPassword('');
    setCode('');
    waiting.forEach(settleOne);
  };

  const close = () => settle((waiter) => waiter.reject(new RecentSignInCancelled()));

  const confirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (waiters.current.length === 0) return;
    setChecking(true);
    setError('');
    try {
      const { data } = await api.post<{ accessToken: string }>('/auth/staff/reauthenticate', {
        password,
        ...(needsCode && code.trim() ? { code: code.trim() } : {}),
      });
      setAccessToken(data.accessToken, 'staff');
      settle((waiter) => waiter.resolve());
    } catch (err) {
      if (errorCode(err) === 'code_required') {
        setNeedsCode(true);
      }
      setError(
        (axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined) || t.recentSignInFailed,
      );
    } finally {
      setChecking(false);
    }
  };

  const dialog = (
    <Modal isOpen={open} onClose={close} title={t.recentSignInTitle}>
      <form onSubmit={confirm} className="space-y-4">
        <p className="text-sm text-ink-muted">{t.recentSignInHint}</p>
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label={t.password}>
          {(props) => (
            <input {...props} type="password" required maxLength={72} autoComplete="current-password" autoFocus
              className={controlClass} value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        {needsCode && (
          <Field label={t.mfaCodeLabel}>
            {(props) => (
              <input {...props} inputMode="numeric" required maxLength={20} autoComplete="one-time-code"
                className={controlClass} value={code} onChange={(e) => setCode(e.target.value)} />
            )}
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={close}>{t.cancel}</Button>
          <Button type="submit" loading={checking}>{t.confirm}</Button>
        </div>
      </form>
    </Modal>
  );

  return { guard, dialog };
}
