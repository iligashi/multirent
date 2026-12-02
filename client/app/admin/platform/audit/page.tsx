'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import api from '@/lib/api';
import { platformRoleLabelKey } from '@/lib/platformRoles';
import { formatDateTime } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import type { PlatformAuditEvent, PlatformAuditFilters, PlatformCompany } from '@/types';

const PAGE_SIZE = 50;

/** Readable names of the actions the API writes; anything else is shown as its key. */
const actionLabels = {
  'tenant.create': 'auditTenantCreate',
  'tenant.invite_owner': 'auditTenantInviteOwner',
  'tenant_invitation.accept': 'auditInvitationAccept',
  'tenant.activate': 'auditTenantActivate',
  'tenant.suspend': 'auditTenantSuspend',
  'tenant.reopen': 'auditTenantReopen',
  'tenant.close': 'auditTenantClose',
  'platform_staff.grant': 'auditStaffGrant',
  'platform_staff.revoke': 'auditStaffRevoke',
  'support_session.open': 'auditSupportOpen',
  'support_session.end': 'auditSupportEnd',
  'support_session.request': 'auditSupportRequest',
  'staff_mfa.enabled': 'auditMfaEnabled',
  'staff_mfa.disabled': 'auditMfaDisabled',
  'staff_mfa.recovery_codes_replaced': 'auditMfaCodesReplaced',
} as const;

interface Filters {
  tenantId: string;
  actorId: string;
  action: string;
  from: string;
  to: string;
  withRequests: boolean;
  sessionId: string;
}

const noFilters: Filters = { tenantId: '', actorId: '', action: '', from: '', to: '', withRequests: false, sessionId: '' };

const selectClass =
  'rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';

const errorMessage = (err: unknown): string => {
  if (axios.isAxiosError<{ error?: string; errors?: { field: string; message: string }[] }>(err)) {
    const data = err.response?.data;
    const first = data?.errors?.[0];
    if (first) return `${first.field}: ${first.message}`;
    if (data?.error) return data.error;
  }
  return 'Request failed';
};

/** The role and person of a platform role change, from its change summary; null for any other event. */
const roleChange = (event: PlatformAuditEvent): { roleKey: string; email: string | null } | null => {
  if (!event.action.startsWith('platform_staff.')) return null;
  const summary = event.change_summary as { role_key?: unknown; email?: unknown } | null;
  if (!summary || typeof summary.role_key !== 'string') return null;
  return { roleKey: summary.role_key, email: typeof summary.email === 'string' ? summary.email : null };
};

const statusClass = (status: number) =>
  status >= 500 ? 'bg-red-100 text-red-700' : status >= 400 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700';

/**
 * The platform audit log (ADR 9 in nexorarent-api): every platform action with who did it, on
 * which company and why, and every request made inside a support session. Read-only; needs
 * platform.audit.read and a two-factor session.
 */
export default function PlatformAuditPage() {
  const { t } = useLanguageStore();
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<PlatformAuditEvent[]>([]);
  const [pagination, setPagination] = useState({ total: 0, pages: 0 });
  const [options, setOptions] = useState<PlatformAuditFilters>({ actions: [], actors: [] });
  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [{ data: filterData }, { data: companyData }] = await Promise.all([
          api.get<PlatformAuditFilters>('/platform/audit/filters'),
          api.get<{ companies: PlatformCompany[] }>('/platform/companies'),
        ]);
        setOptions(filterData);
        setCompanies(companyData.companies);
      } catch {
        // The list below reports the error; the menus stay empty.
      }
    };
    fetchOptions();
  }, []);

  useEffect(() => {
    // A response for filters that have changed since is dropped, so the table never shows the wrong ones.
    let current = true;
    const fetchEvents = async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (filters.tenantId) params.set('tenant_id', filters.tenantId);
      if (filters.actorId) params.set('actor_user_id', filters.actorId);
      if (filters.action) params.set('action', filters.action);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (filters.sessionId) params.set('support_session_id', filters.sessionId);
      else if (filters.withRequests) params.set('requests', 'include');
      try {
        const { data } = await api.get<{ events: PlatformAuditEvent[]; pagination: { total: number; pages: number } }>(
          `/platform/audit?${params.toString()}`,
        );
        if (!current) return;
        setEvents(data.events);
        setPagination(data.pagination);
        setError('');
        setMfaRequired(false);
      } catch (err) {
        if (!current) return;
        if (axios.isAxiosError<{ code?: string }>(err) && err.response?.data?.code === 'mfa_required') {
          setMfaRequired(true);
        } else {
          setError(errorMessage(err));
        }
        setEvents([]);
      } finally {
        if (current) setLoading(false);
      }
    };
    fetchEvents();
    return () => {
      current = false;
    };
  }, [filters, page]);

  const update = (changes: Partial<Filters>) => {
    setLoading(true);
    setExpanded(null);
    setPage(1);
    setFilters((current) => ({ ...current, ...changes }));
  };

  const goTo = (next: number) => {
    setLoading(true);
    setExpanded(null);
    setPage(next);
  };

  const actionLabel = (action: string) =>
    action in actionLabels ? t[actionLabels[action as keyof typeof actionLabels]] : action;

  const filtered = JSON.stringify(filters) !== JSON.stringify(noFilters);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.auditLogTitle}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t.auditLogIntro}</p>
      </div>

      {mfaRequired && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          <span>{t.mfaRequiredNotice}</span>
          <Link href="/admin/security" className="font-medium text-primary hover:underline">{t.mfaSetUpNow}</Link>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-card shadow-sm p-4">
        <select aria-label={t.auditCompany} className={selectClass} value={filters.tenantId} onChange={(e) => update({ tenantId: e.target.value })}>
          <option value="">{t.auditAllCompanies}</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
        <select aria-label={t.auditWho} className={selectClass} value={filters.actorId} onChange={(e) => update({ actorId: e.target.value })}>
          <option value="">{t.auditAllPeople}</option>
          {options.actors.map((actor) => <option key={actor.id} value={actor.id}>{actor.name ? `${actor.name} (${actor.email})` : actor.email}</option>)}
        </select>
        <select aria-label={t.auditAction} className={selectClass} value={filters.action} onChange={(e) => update({ action: e.target.value })}>
          <option value="">{t.auditAllActions}</option>
          {options.actions.map((action) => <option key={action} value={action}>{actionLabel(action)}</option>)}
        </select>
        <label className="flex flex-col text-xs text-ink-muted">
          {t.auditFrom}
          <input type="date" className={selectClass} value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} />
        </label>
        <label className="flex flex-col text-xs text-ink-muted">
          {t.auditTo}
          <input type="date" className={selectClass} value={filters.to} min={filters.from || undefined} onChange={(e) => update({ to: e.target.value })} />
        </label>
        {!filters.sessionId && (
          <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
            <input type="checkbox" checked={filters.withRequests} onChange={(e) => update({ withRequests: e.target.checked })} />
            {t.auditShowRequests}
          </label>
        )}
        {filtered && (
          <button onClick={() => update(noFilters)} className="py-2 text-sm font-medium text-primary hover:underline">{t.auditClearFilters}</button>
        )}
      </div>

      {filters.sessionId && (
        <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-900">
          <span>{t.auditSessionFilter.replace('{id}', filters.sessionId.slice(0, 8))}</span>
          <button onClick={() => update({ sessionId: '' })} className="rounded p-1 hover:bg-blue-100" aria-label={t.auditClearFilters}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-line bg-card shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50 text-xs uppercase text-ink-muted">
            <tr>
              <th className="w-8 px-2 py-3" />
              <th className="px-4 py-3 font-medium">{t.auditWhen}</th>
              <th className="px-4 py-3 font-medium">{t.auditWho}</th>
              <th className="px-4 py-3 font-medium">{t.auditAction}</th>
              <th className="px-4 py-3 font-medium">{t.auditCompany}</th>
              <th className="px-4 py-3 font-medium">{t.auditDetails}</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : undefined}>
            {events.map((event) => {
              const open = expanded === event.id;
              const hasChanges = event.change_summary !== null && event.change_summary !== undefined;
              return (
                <Fragment key={event.id}>
                  <tr className="border-b border-line align-top">
                    <td className="px-2 py-3">
                      {hasChanges && (
                        <button
                          onClick={() => setExpanded(open ? null : event.id)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-expanded={open}
                          aria-label={t.auditChanges}
                        >
                          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatDateTime(event.created_at)}</td>
                    <td className="px-4 py-3">
                      {event.actor ? (
                        <>
                          <p className="text-ink">{event.actor.name ?? event.actor.email}</p>
                          {event.actor.name && <p className="text-xs text-ink-muted">{event.actor.email}</p>}
                        </>
                      ) : (
                        <p className="italic text-ink-muted">{t.auditSystem}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{actionLabel(event.action)}</p>
                      <p className="font-mono text-xs text-slate-400">{event.action}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{event.tenant?.name ?? '—'}</td>
                    <td className="max-w-md px-4 py-3 text-slate-700">
                      {event.method && event.path && (
                        <p className="flex flex-wrap items-center gap-2 font-mono text-xs">
                          <span className="font-semibold">{event.method}</span>
                          <span className="break-all">{event.path}</span>
                          {event.status_code !== null && (
                            <span className={`rounded px-1.5 py-0.5 ${statusClass(event.status_code)}`}>{event.status_code}</span>
                          )}
                        </p>
                      )}
                      {(() => {
                        const change = roleChange(event);
                        if (!change) return null;
                        const labelKey = platformRoleLabelKey(change.roleKey);
                        return (
                          <p className="mb-1 break-words font-medium text-ink">
                            {labelKey ? t[labelKey] : change.roleKey}
                            {change.email && <span className="font-normal text-ink-muted"> · {change.email}</span>}
                          </p>
                        );
                      })()}
                      {event.reason && <p className="break-words">{event.reason}</p>}
                      {event.support_session_id && !filters.sessionId && (
                        <button
                          onClick={() => update({ sessionId: event.support_session_id ?? '' })}
                          className="mt-1 text-xs font-medium text-primary hover:underline"
                        >
                          {t.auditShowSession}
                        </button>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr className="border-b border-line bg-slate-50">
                      <td />
                      <td colSpan={5} className="px-4 py-3">
                        <p className="mb-1 text-xs font-medium uppercase text-ink-muted">{t.auditChanges}</p>
                        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-white p-3 font-mono text-xs text-slate-800">
                          {JSON.stringify(event.change_summary, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!loading && events.length === 0 && !error && !mfaRequired && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">{t.auditEmpty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            {t.auditPageOf
              .replace('{page}', String(page))
              .replace('{pages}', String(pagination.pages))
              .replace('{total}', String(pagination.total))}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => goTo(page - 1)}
              disabled={page <= 1 || loading}
              className="rounded-lg border border-line bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {t.auditPrevious}
            </button>
            <button
              onClick={() => goTo(page + 1)}
              disabled={page >= pagination.pages || loading}
              className="rounded-lg border border-line bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {t.auditNext}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
