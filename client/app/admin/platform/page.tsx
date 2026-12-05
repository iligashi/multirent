'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { Plus, X, Copy, Check, LifeBuoy, Search, CreditCard } from 'lucide-react';
import { Button, Card, Notice, PageHeader, controlClass } from '@/components/app';
import api from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { formatCents, formatDate } from '@/lib/utils';
import AdminBadge from '@/components/admin/AdminBadge';
import { useLanguageStore } from '@/stores/languageStore';
import { useStaffAccessStore } from '@/stores/staffAccessStore';
import type { BillingOverview, OwnerInvitation, PlatformCompany, SupportSession } from '@/types';

type Transition = 'activate' | 'suspend' | 'reopen' | 'close';

/** Which statuses each change starts from, and the permission it needs (ADR 9 in nexorarent-api). */
const transitions: Record<Transition, { from: PlatformCompany['status'][]; permission: string }> = {
  activate: { from: ['trial'], permission: 'platform.tenants.status' },
  suspend: { from: ['trial', 'active'], permission: 'platform.tenants.status' },
  reopen: { from: ['suspended'], permission: 'platform.tenants.status' },
  close: { from: ['provisioning', 'trial', 'active', 'suspended'], permission: 'platform.tenants.close' },
};

/** The API's message, and for a validation error the first field's message. */
const errorMessage = (err: unknown): string => {
  if (axios.isAxiosError<{ error?: string; errors?: { field: string; message: string }[] }>(err)) {
    const data = err.response?.data;
    const first = data?.errors?.[0];
    if (first) return `${first.field}: ${first.message}`;
    if (data?.error) return data.error;
  }
  return 'Request failed';
};

/** Lowercase ASCII, digits and single hyphens: a suggestion the API still checks. */
const suggestSlug = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/, '');

const inputClass = controlClass;

const companyStatuses: PlatformCompany['status'][] = ['provisioning', 'trial', 'active', 'suspended', 'closed'];

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
      </div>
    </div>
  );
}

export default function PlatformCompaniesPage() {
  const { t } = useLanguageStore();
  const permissions = useStaffAccessStore((state) => state.platformPermissions);
  const can = (permission: string) => permissions.includes(permission);

  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  // The platform area needs a session that began with a code (ADR 10 in nexorarent-api).
  const [mfaRequired, setMfaRequired] = useState(false);

  const [creating, setCreating] = useState(false);
  const [inviting, setInviting] = useState<PlatformCompany | null>(null);
  const [changing, setChanging] = useState<{ company: PlatformCompany; transition: Transition } | null>(null);
  const [invitation, setInvitation] = useState<OwnerInvitation | null>(null);
  const [supporting, setSupporting] = useState<PlatformCompany | null>(null);
  const [billingOf, setBillingOf] = useState<PlatformCompany | null>(null);

  // Bumped after every change, which loads the list again.
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const { data } = await api.get<{ companies: PlatformCompany[] }>('/platform/companies');
        setCompanies(data.companies);
        setLoadError('');
        setMfaRequired(false);
      } catch (err) {
        if (axios.isAxiosError<{ code?: string }>(err) && err.response?.data?.code === 'mfa_required') {
          setMfaRequired(true);
        } else {
          setLoadError(errorMessage(err));
        }
      } finally {
        setLoading(false);
      }
    };
    fetchCompanies();
  }, [version]);

  // Searched and filtered here: the list is every company, already loaded.
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return companies.filter((c) =>
      (!statusFilter || c.status === statusFilter)
      && (!needle || c.name.toLowerCase().includes(needle) || c.slug.includes(needle) || c.domains.some((d) => d.includes(needle))));
  }, [companies, query, statusFilter]);
  const overview = [
    { label: t.overviewCompanies, value: companies.length },
    { label: t.overviewActive, value: companies.filter((c) => c.status === 'active').length },
    { label: t.overviewTrial, value: companies.filter((c) => c.status === 'trial').length },
    { label: t.overviewSuspended, value: companies.filter((c) => c.status === 'suspended').length },
  ];

  const transitionLabel: Record<Transition, string> = {
    activate: t.activateCompany,
    suspend: t.suspendCompany,
    reopen: t.reopenCompany,
    close: t.closeCompany,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t.platformAdminLabel}
        title={t.platformCompaniesTitle}
        description={t.platformCompaniesSubtitle}
        actions={can('platform.tenants.create') && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            {t.newCompany}
          </Button>
        )}
      />

      {loadError && <Notice tone="danger">{loadError}</Notice>}
      {mfaRequired && (
        <Notice tone="warning">
          {t.mfaRequiredNotice}{' '}
          <Link href="/admin/security" className="font-medium text-primary hover:underline">{t.mfaSetUpNow}</Link>
        </Notice>
      )}

      {!loading && !mfaRequired && !loadError && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {overview.map((item) => (
            <Card key={item.label} className="px-5 py-4">
              <dt className="text-sm text-ink-muted">{item.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{item.value}</dd>
            </Card>
          ))}
        </dl>
      )}

      {!loadError && !mfaRequired && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative w-full max-w-xs">
              <span className="sr-only">{t.search}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchCompanies}
                className={`${controlClass} pl-9`}
              />
            </label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${controlClass} w-auto`} aria-label={t.status}>
              <option value="">{t.allStatuses}</option>
              {companyStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line bg-card shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-slate-50 text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">{t.companyLabel}</th>
                  <th className="px-4 py-3 font-medium">{t.status}</th>
                  <th className="px-4 py-3 font-medium">{t.domainsLabel}</th>
                  <th className="px-4 py-3 font-medium">{t.ownersLabel}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">{t.loading}</td>
                  </tr>
                )}
                {!loading && shown.length === 0 && !loadError && !mfaRequired && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">{t.noCompanies}</td>
                  </tr>
                )}
                {shown.map((company) => (
                  <tr key={company.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{company.name}</p>
                      <p className="text-xs text-ink-muted">{company.slug} · {formatDate(company.created_at)}</p>
                    </td>
                    <td className="px-4 py-3"><AdminBadge status={company.status} /></td>
                    <td className="px-4 py-3 text-slate-700">
                      {company.domains.length > 0 ? company.domains.map((domain) => <p key={domain}>{domain}</p>) : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {company.owners.map((owner) => <p key={owner}>{owner}</p>)}
                      {company.owners.length === 0 && !company.pending_owner_invitation && <p className="text-slate-400">{t.noOwnerYet}</p>}
                      {company.pending_owner_invitation && (
                        <p className="text-xs text-amber-700">
                          {company.pending_owner_invitation.email} · {t.invitationPending} {formatDate(company.pending_owner_invitation.expires_at)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          onClick={() => setBillingOf(company)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <CreditCard className="h-3.5 w-3.5" aria-hidden />
                          {t.adminBillingLabel}
                        </button>
                        {can('platform.support.read') && (company.status === 'trial' || company.status === 'active') && (
                          <button
                            onClick={() => setSupporting(company)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50"
                          >
                            <LifeBuoy className="h-3.5 w-3.5" aria-hidden />
                            {t.supportAccess}
                          </button>
                        )}
                        {can('platform.tenants.invite_owner') && company.status !== 'closed' && (
                          <button onClick={() => setInviting(company)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                            {t.inviteOwner}
                          </button>
                        )}
                        {(Object.keys(transitions) as Transition[])
                          .filter((name) => transitions[name].from.includes(company.status) && can(transitions[name].permission))
                          .map((name) => (
                            <button
                              key={name}
                              onClick={() => setChanging({ company, transition: name })}
                              className={
                                name === 'close' || name === 'suspend'
                                  ? 'rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50'
                                  : 'rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50'
                              }
                            >
                              {transitionLabel[name]}
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {creating && (
        <CreateCompanyDialog
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false);
            setInvitation(created);
            load();
          }}
        />
      )}

      {inviting && (
        <InviteOwnerDialog
          company={inviting}
          onClose={() => setInviting(null)}
          onInvited={(created) => {
            setInviting(null);
            setInvitation(created);
            load();
          }}
        />
      )}

      {changing && (
        <StatusDialog
          company={changing.company}
          transition={changing.transition}
          label={transitionLabel[changing.transition]}
          onClose={() => setChanging(null)}
          onChanged={() => {
            setChanging(null);
            load();
          }}
        />
      )}

      {invitation && <InvitationLinkDialog invitation={invitation} onClose={() => setInvitation(null)} />}

      {supporting && (
        <SupportSessionDialog company={supporting} canWrite={can('platform.support.write')} onClose={() => setSupporting(null)} />
      )}

      {billingOf && (
        <BillingDialog company={billingOf} canManage={can('platform.billing.manage')} onClose={() => setBillingOf(null)} />
      )}
    </div>
  );
}

function CreateCompanyDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (invitation: OwnerInvitation) => void }) {
  const { t } = useLanguageStore();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ owner_invitation: OwnerInvitation }>('/platform/companies', { name, slug, owner_email: ownerEmail });
      onCreated(data.owner_invitation);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Dialog title={t.newCompany} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.companyName}</span>
          <input
            className={inputClass}
            value={name}
            required
            maxLength={200}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugEdited) setSlug(suggestSlug(e.target.value));
            }}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.companySlug}</span>
          <input
            className={inputClass}
            value={slug}
            required
            maxLength={63}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugEdited(true);
            }}
          />
          <span className="block text-xs text-ink-muted">{t.companySlugHint.replace('{slug}', slug || 'slug')}</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.ownerEmail}</span>
          <input className={inputClass} type="email" value={ownerEmail} required maxLength={255} onChange={(e) => setOwnerEmail(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">{t.cancel}</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60">
            {saving ? t.saving : t.createCompany}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function InviteOwnerDialog({ company, onClose, onInvited }: { company: PlatformCompany; onClose: () => void; onInvited: (invitation: OwnerInvitation) => void }) {
  const { t } = useLanguageStore();
  const [email, setEmail] = useState(company.pending_owner_invitation?.email ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ owner_invitation: OwnerInvitation }>(`/platform/companies/${company.id}/owner-invitation`, { email });
      onInvited(data.owner_invitation);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Dialog title={`${t.inviteOwner}: ${company.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.ownerEmail}</span>
          <input className={inputClass} type="email" value={email} required maxLength={255} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">{t.cancel}</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60">
            {saving ? t.saving : t.inviteOwner}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function StatusDialog({
  company, transition, label, onClose, onChanged,
}: { company: PlatformCompany; transition: Transition; label: string; onClose: () => void; onChanged: () => void }) {
  const { t } = useLanguageStore();
  const [reason, setReason] = useState('');
  const [confirmSlug, setConfirmSlug] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const closing = transition === 'close';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post(`/platform/companies/${company.id}/${transition}`, closing ? { reason, confirm_slug: confirmSlug } : { reason });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Dialog title={`${label}: ${company.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.reasonLabel}</span>
          <textarea className={inputClass} rows={3} value={reason} required minLength={3} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <span className="block text-xs text-ink-muted">{t.reasonHint}</span>
        </label>
        {closing && (
          <label className="block space-y-1 text-sm">
            <span className="block text-red-700">{t.confirmSlugHint}</span>
            <input className={inputClass} value={confirmSlug} required placeholder={company.slug} onChange={(e) => setConfirmSlug(e.target.value)} />
          </label>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">{t.cancel}</button>
          <button
            type="submit"
            disabled={saving || (closing && confirmSlug !== company.slug)}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? t.saving : label}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * A company's MultiRent subscription as the platform sees it (ADR 21 in nexorarent-api), and the
 * complimentary switch for platform.billing.manage: on means never charged, off starts a 14-day
 * trial. Every switch needs a reason and is audited.
 */
function BillingDialog({ company, canManage, onClose }: { company: PlatformCompany; canManage: boolean; onClose: () => void }) {
  const { t } = useLanguageStore();
  const [billing, setBilling] = useState<BillingOverview | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<BillingOverview>(`/platform/companies/${company.id}/billing`)
      .then(({ data }) => setBilling(data))
      .catch((err) => setError(errorMessage(err)));
  }, [company.id]);

  const complimentary = billing?.subscription.status === 'complimentary';

  const downloadInvoice = async (invoiceId: string, number: string) => {
    setError('');
    try {
      await downloadFile(`/platform/companies/${encodeURIComponent(company.id)}/billing/invoices/${encodeURIComponent(invoiceId)}/pdf`, `${number}.pdf`);
    } catch {
      setError(t.billingPdfFailed);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put<BillingOverview>(`/platform/companies/${company.id}/billing/complimentary`, { complimentary: !complimentary, reason });
      setBilling(data);
      setReason('');
    } catch (err) {
      setError(errorMessage(err));
    }
    setSaving(false);
  };

  const date = (value: string | null) => (value ? formatDate(value) : '—');
  const sub = billing?.subscription;
  const statusLine = sub && {
    trialing: t.billingStatusTrialing.replace('{date}', date(sub.trial_ends_at)),
    active: t.billingStatusActive.replace('{date}', date(sub.current_period_end)),
    past_due: t.billingStatusPastDue.replace('{date}', date(sub.past_due_since)),
    canceled: t.billingStatusCanceled,
    complimentary: t.billingStatusComplimentary,
  }[sub.status];
  const standing = billing && {
    ok: t.billingStandingOk,
    grace: t.billingStandingGrace.replace('{days}', String(billing.standing.grace_days_left ?? 0)),
    bookings_paused: t.billingStandingPaused,
  }[billing.standing.value];

  return (
    <Dialog title={`${t.adminBillingLabel}: ${company.name}`} onClose={onClose}>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {!billing && !error && <p className="text-sm text-ink-muted">{t.loading}</p>}
      {billing && sub && (
        <>
          {!billing.billing_on && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">{t.billingOff}</p>}
          {billing.billing_on && !billing.live && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t.billingDemoNotice}</p>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-muted">{t.billingStatus}</dt>
            <dd className="font-medium text-ink">{statusLine}</dd>
            <dt className="text-ink-muted">{t.billingPlan}</dt>
            <dd className="text-ink">{billing.plan.name}</dd>
            <dt className="text-ink-muted">{t.billingActiveBranches}</dt>
            <dd className="text-ink">{billing.active_branches}</dd>
            <dt className="text-ink-muted">{t.billingNextCharge}</dt>
            <dd className="text-ink">
              {sub.status === 'past_due' || sub.status === 'canceled'
                ? t.billingDueNow.replace('{amount}', formatCents(billing.next_charge_cents, billing.plan.currency))
                : billing.next_charge_at
                ? t.billingNextChargeOn.replace('{amount}', formatCents(billing.next_charge_cents, billing.plan.currency)).replace('{date}', date(billing.next_charge_at))
                : t.billingNoNextCharge}
            </dd>
          </dl>
          <div className="space-y-1">
            <p className="text-sm font-medium text-ink">{t.billingInvoices}</p>
            {billing.invoices.length === 0
              ? <p className="text-sm text-ink-muted">{t.billingNoInvoices}</p>
              : (
                <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm">
                  {billing.invoices.map((invoice) => (
                    <li key={invoice.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                      <span className="font-medium text-ink">{invoice.number}</span>
                      <span className="text-slate-600">{formatDate(invoice.period_start)} – {formatDate(invoice.period_end)}</span>
                      <span className="tabular-nums text-slate-700">{formatCents(invoice.total_cents, invoice.currency)}</span>
                      <span className="ml-auto flex items-center gap-2">
                        {invoice.status === 'paid'
                          ? <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{t.billingPaid}</span>
                          : <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700" title={invoice.failure_reason ?? undefined}>{t.billingFailed}</span>}
                        <button type="button" onClick={() => downloadInvoice(invoice.id, invoice.number)}
                          aria-label={t.billingInvoicePdfLabel.replace('{number}', invoice.number)}
                          className="rounded border border-line px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          {t.billingInvoicePdf}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
          </div>
          <p className={billing.standing.value === 'ok' ? 'text-sm text-emerald-700' : 'text-sm font-medium text-red-700'}>
            {standing}{billing.standing.may_suspend ? ` · ${t.billingMaySuspend}` : ''}
          </p>
          {canManage && (
            <form onSubmit={submit} className="space-y-3 border-t border-line pt-4">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">{t.reasonLabel}</span>
                <textarea className={inputClass} rows={2} value={reason} required minLength={3} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              </label>
              <div className="flex justify-end">
                <Button type="submit" variant={complimentary ? 'primary' : 'secondary'} loading={saving}>
                  {complimentary ? t.billingEndComplimentary : t.billingMakeComplimentary}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </Dialog>
  );
}

/** The link carries the token in its fragment, which browsers never send to a server or in a Referer. */
function InvitationLinkDialog({ invitation, onClose }: { invitation: OwnerInvitation; onClose: () => void }) {
  const { t } = useLanguageStore();
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/staff/invitation#token=${encodeURIComponent(invitation.token)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Clipboard blocked: the link stays selectable in the field.
    }
  };

  return (
    <Dialog title={t.invitationLink} onClose={onClose}>
      <p className="text-sm text-slate-600">{invitation.email}</p>
      <div className="flex gap-2">
        <input className={inputClass} readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t.invitationLink} />
        <button onClick={copy} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-sm text-slate-700 hover:bg-slate-50">
          {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
          {copied ? t.copied : t.copy}
        </button>
      </div>
      <p className="text-xs text-amber-700">{t.invitationLinkHint}</p>
      <div className="flex justify-end">
        <button onClick={onClose} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">{t.close}</button>
      </div>
    </Dialog>
  );
}

/**
 * Opens a support session (ADR 9 in nexorarent-api): the only way to see a company's data. The
 * company's owner sees who opened it, why and when, and every request is recorded.
 */
function SupportSessionDialog({ company, canWrite, onClose }: { company: PlatformCompany; canWrite: boolean; onClose: () => void }) {
  const { t } = useLanguageStore();
  const router = useRouter();
  const startSupport = useStaffAccessStore((state) => state.startSupport);
  const [reason, setReason] = useState('');
  const [ticketRef, setTicketRef] = useState('');
  const [mode, setMode] = useState<'read' | 'write'>('read');
  const [minutes, setMinutes] = useState(30);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ support_session: SupportSession }>(`/platform/companies/${company.id}/support-sessions`, {
        reason,
        mode,
        minutes,
        ...(ticketRef.trim() ? { ticket_ref: ticketRef } : {}),
      });
      startSupport(data.support_session);
      router.push('/admin');
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Dialog title={`${t.openSupportSession}: ${company.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.reasonLabel}</span>
          <textarea className={inputClass} rows={3} value={reason} required minLength={3} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <span className="block text-xs text-ink-muted">{t.supportReasonHint}</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">{t.ticketRefLabel}</span>
          <input className={inputClass} value={ticketRef} maxLength={100} onChange={(e) => setTicketRef(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{t.supportModeLabel}</span>
            <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as 'read' | 'write')}>
              <option value="read">{t.supportModeRead}</option>
              {canWrite && <option value="write">{t.supportModeWrite}</option>}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{t.supportMinutesLabel}</span>
            <input
              className={inputClass}
              type="number"
              min={1}
              max={60}
              required
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">{t.cancel}</button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? t.saving : t.startSupport}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
