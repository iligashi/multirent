'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { Plus, X, Copy, Check, LifeBuoy } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/utils';
import AdminBadge from '@/components/admin/AdminBadge';
import { useLanguageStore } from '@/stores/languageStore';
import { useStaffAccessStore } from '@/stores/staffAccessStore';
import type { OwnerInvitation, PlatformCompany, SupportSession } from '@/types';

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

const inputClass =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF4D30]/30';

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
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-outfit text-lg font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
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

  const transitionLabel: Record<Transition, string> = {
    activate: t.activateCompany,
    suspend: t.suspendCompany,
    reopen: t.reopenCompany,
    close: t.closeCompany,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-outfit text-2xl font-bold text-gray-900">{t.platformCompaniesTitle}</h1>
        {can('platform.tenants.create') && (
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FF4D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#e8432a]"
          >
            <Plus className="h-4 w-4" />
            {t.newCompany}
          </button>
        )}
      </div>

      {loadError && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{loadError}</p>}
      {mfaRequired && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          <span>{t.mfaRequiredNotice}</span>
          <Link href="/admin/security" className="font-medium text-[#FF4D30] hover:underline">{t.mfaSetUpNow}</Link>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">{t.companyLabel}</th>
              <th className="px-4 py-3 font-medium">{t.status}</th>
              <th className="px-4 py-3 font-medium">{t.domainsLabel}</th>
              <th className="px-4 py-3 font-medium">{t.ownersLabel}</th>
              <th className="px-4 py-3 font-medium text-right">{t.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">{t.loading}</td>
              </tr>
            )}
            {!loading && companies.length === 0 && !loadError && !mfaRequired && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">{t.noCompanies}</td>
              </tr>
            )}
            {companies.map((company) => (
              <tr key={company.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{company.name}</p>
                  <p className="text-xs text-gray-500">{company.slug} · {formatDate(company.created_at)}</p>
                </td>
                <td className="px-4 py-3"><AdminBadge status={company.status} /></td>
                <td className="px-4 py-3 text-gray-700">
                  {company.domains.length > 0 ? company.domains.map((domain) => <p key={domain}>{domain}</p>) : '—'}
                </td>
                <td className="px-4 py-3 text-gray-700">
                  {company.owners.map((owner) => <p key={owner}>{owner}</p>)}
                  {company.owners.length === 0 && !company.pending_owner_invitation && <p className="text-gray-400">{t.noOwnerYet}</p>}
                  {company.pending_owner_invitation && (
                    <p className="text-xs text-amber-700">
                      {company.pending_owner_invitation.email} · {t.invitationPending} {formatDate(company.pending_owner_invitation.expires_at)}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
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
                      <button onClick={() => setInviting(company)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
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
                              : 'rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50'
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
          <span className="font-medium text-gray-700">{t.companyName}</span>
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
          <span className="font-medium text-gray-700">{t.companySlug}</span>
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
          <span className="block text-xs text-gray-500">{t.companySlugHint.replace('{slug}', slug || 'slug')}</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-gray-700">{t.ownerEmail}</span>
          <input className={inputClass} type="email" value={ownerEmail} required maxLength={255} onChange={(e) => setOwnerEmail(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">{t.cancel}</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-[#FF4D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#e8432a] disabled:opacity-60">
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
          <span className="font-medium text-gray-700">{t.ownerEmail}</span>
          <input className={inputClass} type="email" value={email} required maxLength={255} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">{t.cancel}</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-[#FF4D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#e8432a] disabled:opacity-60">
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
          <span className="font-medium text-gray-700">{t.reasonLabel}</span>
          <textarea className={inputClass} rows={3} value={reason} required minLength={3} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <span className="block text-xs text-gray-500">{t.reasonHint}</span>
        </label>
        {closing && (
          <label className="block space-y-1 text-sm">
            <span className="block text-red-700">{t.confirmSlugHint}</span>
            <input className={inputClass} value={confirmSlug} required placeholder={company.slug} onChange={(e) => setConfirmSlug(e.target.value)} />
          </label>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">{t.cancel}</button>
          <button
            type="submit"
            disabled={saving || (closing && confirmSlug !== company.slug)}
            className="rounded-lg bg-[#FF4D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#e8432a] disabled:opacity-60"
          >
            {saving ? t.saving : label}
          </button>
        </div>
      </form>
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
      <p className="text-sm text-gray-600">{invitation.email}</p>
      <div className="flex gap-2">
        <input className={inputClass} readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t.invitationLink} />
        <button onClick={copy} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-3 text-sm text-gray-700 hover:bg-gray-50">
          {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
          {copied ? t.copied : t.copy}
        </button>
      </div>
      <p className="text-xs text-amber-700">{t.invitationLinkHint}</p>
      <div className="flex justify-end">
        <button onClick={onClose} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">{t.close}</button>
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
          <span className="font-medium text-gray-700">{t.reasonLabel}</span>
          <textarea className={inputClass} rows={3} value={reason} required minLength={3} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <span className="block text-xs text-gray-500">{t.supportReasonHint}</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-gray-700">{t.ticketRefLabel}</span>
          <input className={inputClass} value={ticketRef} maxLength={100} onChange={(e) => setTicketRef(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-gray-700">{t.supportModeLabel}</span>
            <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as 'read' | 'write')}>
              <option value="read">{t.supportModeRead}</option>
              {canWrite && <option value="write">{t.supportModeWrite}</option>}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-gray-700">{t.supportMinutesLabel}</span>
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
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">{t.cancel}</button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#FF4D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#e8432a] disabled:opacity-60"
          >
            {saving ? t.saving : t.startSupport}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
