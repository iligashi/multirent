'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { X } from 'lucide-react';
import api from '@/lib/api';
import { platformRoleLabelKey } from '@/lib/platformRoles';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import {
  Button, Card, CardHeader, EmptyState, ErrorState, Field, LoadingState, Notice, PageHeader, StatusBadge, controlClass,
} from '@/components/app';
import type { PlatformRoleInfo, PlatformStaffMember } from '@/types';


interface ApiError {
  error?: string;
  code?: string;
  errors?: { field: string; message: string }[];
}

const errorOf = (err: unknown): { message: string; code?: string } => {
  if (axios.isAxiosError<ApiError>(err)) {
    const data = err.response?.data;
    const first = data?.errors?.[0];
    if (first) return { message: `${first.field}: ${first.message}` };
    if (data?.error) return { message: data.error, code: data.code };
  }
  return { message: 'Request failed' };
};

interface Pending {
  member: PlatformStaffMember;
  roleKey: string;
}

/**
 * The platform team (ADR 9 in nexorarent-api): who holds which platform role, granting one and
 * removing one, each with a reason that goes to the audit log. Needs platform.staff.grant and a
 * two-factor session; nobody changes their own roles.
 */
export default function PlatformStaffPage() {
  const { t } = useLanguageStore();
  const me = useAuthStore((state) => state.staffUser);
  const [staff, setStaff] = useState<PlatformStaffMember[]>([]);
  const [roles, setRoles] = useState<PlatformRoleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [notice, setNotice] = useState('');

  const [email, setEmail] = useState('');
  const [roleKey, setRoleKey] = useState('');
  const [reason, setReason] = useState('');
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState('');

  const [pending, setPending] = useState<Pending | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState('');

  const roleName = (key: string) => {
    const labelKey = platformRoleLabelKey(key);
    return labelKey ? t[labelKey] : key;
  };
  const personName = (member: PlatformStaffMember) =>
    [member.first_name, member.last_name].filter(Boolean).join(' ') || member.email;

  // Bumped after a grant or revocation to read the list again.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const fetchStaff = async () => {
      try {
        const { data } = await api.get<{ staff: PlatformStaffMember[]; roles: PlatformRoleInfo[] }>('/platform/staff');
        if (!current) return;
        setStaff(data.staff);
        setRoles(data.roles);
        setRoleKey((selected) => selected || data.roles.find((role) => role.key !== 'platform_owner')?.key || '');
        setLoadError('');
        setMfaRequired(false);
      } catch (err) {
        if (!current) return;
        const { message, code } = errorOf(err);
        if (code === 'mfa_required') setMfaRequired(true);
        else setLoadError(message);
      } finally {
        if (current) setLoading(false);
      }
    };
    fetchStaff();
    return () => {
      current = false;
    };
  }, [version]);

  const grant = async (event: React.FormEvent) => {
    event.preventDefault();
    setGranting(true);
    setGrantError('');
    setNotice('');
    try {
      await api.post('/platform/staff', { email: email.trim(), role_key: roleKey, reason: reason.trim() });
      setEmail('');
      setReason('');
      setNotice(t.platformStaffGranted);
      setVersion((v) => v + 1);
    } catch (err) {
      setGrantError(errorOf(err).message);
    } finally {
      setGranting(false);
    }
  };

  const startRevoke = (member: PlatformStaffMember, key: string) => {
    setPending({ member, roleKey: key });
    setRevokeReason('');
    setRevokeError('');
    setNotice('');
  };

  const revoke = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pending) return;
    setRevoking(true);
    setRevokeError('');
    try {
      const { data } = await api.post<{ ended_support_sessions: number }>(
        `/platform/staff/${encodeURIComponent(pending.member.user_id)}/revoke`,
        { role_key: pending.roleKey, reason: revokeReason.trim() },
      );
      setPending(null);
      setNotice(data.ended_support_sessions > 0
        ? t.platformStaffRevokedSessions.replace('{count}', String(data.ended_support_sessions))
        : t.platformStaffRevoked);
      setVersion((v) => v + 1);
    } catch (err) {
      setRevokeError(errorOf(err).message);
    } finally {
      setRevoking(false);
    }
  };

  const reasonValid = (value: string) => value.trim().length >= 3;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t.navGroupPlatform} title={t.platformStaffTitle} description={t.platformStaffIntro} />

      {mfaRequired && (
        <Notice tone="warning">
          {t.mfaRequiredNotice}{' '}
          <Link href="/admin/security" className="font-medium text-primary hover:underline">{t.mfaSetUpNow}</Link>
        </Notice>
      )}
      {loadError && <ErrorState title={loadError} />}
      {notice && <Notice tone="success">{notice}</Notice>}

      {!mfaRequired && !loadError && (
        <>
          <Card>
            <CardHeader title={t.platformStaffGrantTitle} description={t.platformStaffGrantHint} />
            {grantError && <Notice tone="danger" className="mx-5 mt-5">{grantError}</Notice>}
            <form onSubmit={grant} className="grid gap-4 p-5 md:grid-cols-[1.2fr_1fr_1.5fr_auto] md:items-start">
              <Field label={t.platformStaffEmail}>
                {(props) => (
                  <input {...props} type="email" required autoComplete="off" value={email}
                    onChange={(e) => setEmail(e.target.value)} className={controlClass} placeholder="name@company.com" />
                )}
              </Field>
              <Field label={t.platformStaffRole}>
                {(props) => (
                  <select {...props} value={roleKey} onChange={(e) => setRoleKey(e.target.value)} className={controlClass}>
                    {roles.map((role) => <option key={role.key} value={role.key}>{roleName(role.key)}</option>)}
                  </select>
                )}
              </Field>
              <Field label={t.platformStaffReason} hint={t.platformStaffReasonHint}>
                {(props) => (
                  <input {...props} required minLength={3} maxLength={500} value={reason}
                    onChange={(e) => setReason(e.target.value)} className={controlClass} />
                )}
              </Field>
              <Button type="submit" loading={granting} disabled={!email.trim() || !roleKey || !reasonValid(reason)} className="md:mt-7">
                {t.platformStaffGrant}
              </Button>
            </form>
          </Card>

          {pending && (
            <Card className="border-red-200">
              <form onSubmit={revoke} className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-semibold text-ink">
                    {t.platformStaffRevokeTitle.replace('{role}', roleName(pending.roleKey)).replace('{person}', personName(pending.member))}
                  </h2>
                  <button type="button" onClick={() => setPending(null)} className="rounded p-1 text-ink-muted hover:bg-slate-100" aria-label={t.cancel}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <Field label={t.platformStaffReason} hint={t.platformStaffReasonHint} error={revokeError || undefined}>
                  {(props) => (
                    <input {...props} autoFocus required minLength={3} maxLength={500} value={revokeReason}
                      onChange={(e) => setRevokeReason(e.target.value)} className={controlClass} />
                  )}
                </Field>
                <div className="flex gap-2">
                  <Button type="submit" variant="danger" loading={revoking} disabled={!reasonValid(revokeReason)}>{t.platformStaffRevokeConfirm}</Button>
                  <Button type="button" variant="secondary" onClick={() => setPending(null)}>{t.cancel}</Button>
                </div>
              </form>
            </Card>
          )}

          <Card className="overflow-hidden">
            {loading ? (
              <LoadingState className="py-10" />
            ) : staff.length === 0 ? (
              <EmptyState title={t.platformStaffEmpty} />
            ) : (
              <div>
                <div className="hidden border-b border-line bg-slate-50 px-5 py-3 text-xs font-medium uppercase text-ink-muted sm:grid sm:grid-cols-[minmax(0,1.2fr)_7rem_minmax(0,1.6fr)] sm:gap-4">
                  <span>{t.platformStaffPerson}</span>
                  <span>{t.platformStaffMfa}</span>
                  <span>{t.platformStaffRoles}</span>
                </div>
                <ul>
                  {staff.map((member) => {
                    const isMe = member.user_id === me?.id;
                    return (
                      <li
                        key={member.user_id}
                        className="grid gap-3 border-b border-line px-5 py-4 text-sm last:border-0 sm:grid-cols-[minmax(0,1.2fr)_7rem_minmax(0,1.6fr)] sm:gap-4"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-medium text-ink">
                            {personName(member)}
                            {isMe && <span className="ml-2 text-xs font-normal text-ink-muted">({t.platformStaffYou})</span>}
                          </p>
                          <p className="break-all text-xs text-ink-muted">{member.email}</p>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="text-xs text-ink-muted sm:hidden">{t.platformStaffMfa}:</span>
                          <StatusBadge tone={member.mfa_enabled ? 'success' : 'warning'}>
                            {member.mfa_enabled ? t.platformStaffMfaOn : t.platformStaffMfaOff}
                          </StatusBadge>
                        </div>
                        <ul className="min-w-0 space-y-2">
                          {member.roles.map((role) => (
                            <li key={role.role_key} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <StatusBadge tone={role.role_key === 'platform_owner' ? 'info' : 'neutral'}>{roleName(role.role_key)}</StatusBadge>
                              <span className="break-words text-xs text-ink-muted">
                                {t.platformStaffGrantedBy
                                  .replace('{date}', formatDate(role.granted_at))
                                  .replace('{who}', role.granted_by_email ?? t.platformStaffBootstrap)}
                              </span>
                              {!isMe && (
                                <button
                                  type="button"
                                  onClick={() => startRevoke(member, role.role_key)}
                                  className="text-xs font-medium text-danger hover:underline"
                                >
                                  {t.platformStaffRevoke}
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title={t.platformStaffCatalogTitle} />
            <dl className="divide-y divide-line">
              {roles.map((role) => (
                <div key={role.key} className="grid gap-2 px-5 py-3 sm:grid-cols-[12rem_1fr]">
                  <dt className="text-sm font-medium text-ink">{roleName(role.key)}</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {role.permissions.map((permission) => (
                      <code key={permission} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">{permission}</code>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}
