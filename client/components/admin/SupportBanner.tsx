'use client';

import { useEffect, useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import type { SupportSession } from '@/types';

const remaining = (expiresAt: string) => Math.max(0, new Date(expiresAt).getTime() - Date.now());

const clock = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/**
 * Shown on every admin page while a platform support session is open: which company, which mode,
 * and how long is left. When the time is up the session is over on the API too, so `onExpired`
 * leaves it.
 */
export default function SupportBanner({
  session, onEnd, onExpired,
}: { session: SupportSession; onEnd: () => void; onExpired: () => void }) {
  const { t } = useLanguageStore();
  const [left, setLeft] = useState(() => remaining(session.expires_at));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const ms = remaining(session.expires_at);
      setLeft(ms);
      if (ms === 0) {
        window.clearInterval(timer);
        onExpired();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session.expires_at, onExpired]);

  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 lg:px-6">
      <LifeBuoy className="h-4 w-4 flex-shrink-0" aria-hidden />
      <span className="font-medium">{t.supportBanner.replace('{company}', session.tenant_name)}</span>
      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium">
        {session.mode === 'write' ? t.supportModeWrite : t.supportModeRead}
      </span>
      <span className="tabular-nums">{t.supportEndsIn} {clock(left)}</span>
      <span className="min-w-0 flex-1 truncate text-amber-800" title={session.reason}>{session.reason}</span>
      <button onClick={onEnd} className="rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100">
        {t.endSupportSession}
      </button>
    </div>
  );
}
