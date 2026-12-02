'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import api from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import type { CompanySupportSession } from '@/types';

const pageSize = 50;

/** Still open: not ended and not past its end time. */
const isOpen = (session: CompanySupportSession) => !session.ended_at && new Date(session.expires_at).getTime() > Date.now();

/**
 * Who from the platform opened a support session on this company, why and when, and how many
 * requests it made (ADR 9 in nexorarent-api). Owners and administrators only; the API checks it.
 */
export default function SupportAccessPage() {
  const { t } = useLanguageStore();
  const [sessions, setSessions] = useState<CompanySupportSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The page to load next; each one is added below the ones already shown.
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get<{ support_sessions: CompanySupportSession[]; pagination: { pages: number } }>(
          '/admin/support-sessions', { params: { page, limit: pageSize } });
        setSessions((shown) => (page === 1 ? data.support_sessions : [...shown, ...data.support_sessions]));
        setPages(data.pagination.pages);
      } catch (err) {
        setError((axios.isAxiosError<{ error?: string }>(err) && err.response?.data?.error) || 'Request failed');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [page]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.supportAccessTitle}</h1>
        <p className="max-w-3xl text-sm text-slate-600">{t.supportAccessIntro}</p>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">{t.supportWho}</th>
              <th className="px-4 py-3 font-medium">{t.reasonLabel}</th>
              <th className="px-4 py-3 font-medium">{t.supportModeLabel}</th>
              <th className="px-4 py-3 font-medium">{t.supportWhen}</th>
              <th className="px-4 py-3 font-medium text-right">{t.supportRequests}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">{t.loading}</td></tr>
            )}
            {!loading && !error && sessions.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">{t.supportAccessEmpty}</td></tr>
            )}
            {sessions.map((session) => (
              <tr key={session.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{session.actor_name ?? '—'}</p>
                  <p className="text-xs text-slate-500">{session.actor_email ?? '—'}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  <p>{session.reason}</p>
                  {session.ticket_ref && <p className="text-xs text-slate-500">{session.ticket_ref}</p>}
                </td>
                <td className="px-4 py-3 text-slate-700">{session.mode === 'write' ? t.supportModeWrite : t.supportModeRead}</td>
                <td className="px-4 py-3 text-slate-700">
                  <p>{formatDateTime(session.started_at)}</p>
                  <p className="text-xs text-slate-500">
                    {isOpen(session) ? t.supportOpen : `${t.supportEnded} ${formatDateTime(session.ended_at ?? session.expires_at)}`}
                  </p>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{session.request_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {page < pages && !loading && (
        <div className="flex justify-center">
          <button
            onClick={() => { setLoading(true); setPage((p) => p + 1); }}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.loadMore}
          </button>
        </div>
      )}
    </div>
  );
}
