'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check, Copy, Mail, MapPin, Pencil, UserPlus, UsersRound } from 'lucide-react';
import api from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import Modal from '@/components/ui/Modal';
import { RecentSignInCancelled, useRecentSignIn } from '@/components/admin/RecentSignIn';
import {
  Button, Card, CardHeader, EmptyState, ErrorState, Field, LoadingState, Notice, PageHeader, StatusBadge, controlClass,
} from '@/components/app';
import { useLanguageStore } from '@/stores/languageStore';
import { useStaffAccessStore } from '@/stores/staffAccessStore';
import type { Branch, CompanyStaff, StaffMember } from '@/types';

type Translations = ReturnType<typeof useLanguageStore.getState>['t'];

const owner = 'tenant_owner';

/** The label of each standard role key; an unknown key is shown as it is. */
const roleLabels: Record<string, keyof Translations> = {
  tenant_owner: 'staffRoleTenantOwner',
  tenant_admin: 'staffRoleTenantAdmin',
  branch_manager: 'staffRoleBranchManager',
  operations_manager: 'staffRoleOperationsManager',
  reservation_agent: 'staffRoleReservationAgent',
  fleet_manager: 'staffRoleFleetManager',
  fleet_technician: 'staffRoleFleetTechnician',
  finance_manager: 'staffRoleFinanceManager',
  accountant: 'staffRoleAccountant',
  marketing_manager: 'staffRoleMarketingManager',
  content_editor: 'staffRoleContentEditor',
  customer_support_agent: 'staffRoleCustomerSupportAgent',
  tenant_auditor: 'staffRoleTenantAuditor',
  delivery_driver: 'staffRoleDeliveryDriver',
  operations_staff_legacy: 'staffRoleLegacy',
};

function apiError(err: unknown): string | undefined {
  return axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
}

/** The message to show for a failed change; none when the person closed the password prompt. */
const failure = (err: unknown, fallback: string) => (err instanceof RecentSignInCancelled ? '' : apiError(err) || fallback);

const nameOf = (member: StaffMember) => [member.first_name, member.last_name].filter(Boolean).join(' ') || member.email;

/**
 * The company's own staff (ADR 17 in nexorarent-api): invite colleagues with a role, change roles,
 * limit them to some branches (ADR 18), suspend or remove access. The API needs staff.manage and refuses what this page hides: changing
 * yourself, and owners for anyone but an owner.
 *
 * Without staff.manage, a branch manager sees their own team here instead (ADR 23, /admin/team):
 * members limited to their branches, invited into those branches, with the roles the API offers.
 */
export default function AdminStaffPage() {
  const { t } = useLanguageStore();
  const company = useStaffAccessStore((state) => state.companies.find((c) => c.id === state.companyId));
  const team = company !== undefined && !(company.permissions ?? []).includes('staff.manage');
  const base = team ? '/admin/team' : '/admin/staff';
  const roleLabel = (key: string) => (roleLabels[key] ? t[roleLabels[key]] : key);
  // Changes that touch an owner ask for the password again when the sign-in is not recent (ADR 19).
  const { guard, dialog: recentSignInDialog } = useRecentSignIn();

  const [staff, setStaff] = useState<CompanyStaff | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [listError, setListError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [inviting, setInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('reservation_agent');
  const [inviteBranches, setInviteBranches] = useState<Set<string>>(new Set());
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [branchesFailed, setBranchesFailed] = useState(false);
  const [scoping, setScoping] = useState<StaffMember | null>(null);
  const [chosenBranches, setChosenBranches] = useState<Set<string>>(new Set());

  // Bumped by "Try again" to load the list once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.get<CompanyStaff>(base)
      .then(({ data }) => {
        if (!current) return;
        setStaff(data);
        setLoadFailed(false);
      })
      .catch(() => {
        if (current) setLoadFailed(true);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    // The names of the branches a member is limited to; without them the page still works, but
    // branches cannot be set (saving would send an empty list, which means the whole company).
    api.get<{ branches: Branch[] }>('/admin/branches')
      .then(({ data }) => {
        if (!current) return;
        setBranches(data.branches);
        setBranchesFailed(false);
      })
      .catch(() => {
        if (current) setBranchesFailed(true);
      });
    return () => {
      current = false;
    };
  }, [attempt, base]);

  const managesOwners = staff?.manages_owners ?? false;
  /** What the API would refuse anyway: yourself, and an owner unless you are one. */
  const canChange = (member: StaffMember) => !member.is_you && (managesOwners || !member.roles.includes(owner));
  const givable = (staff?.assignable_roles ?? []).filter((key) => managesOwners || key !== owner);
  // A branch manager picks only from their own branches; everyone else from the company's.
  const pickable = team ? branches?.filter((branch) => staff?.branch_ids?.includes(branch.id)) ?? null : branches;

  const replaceMember = (member: StaffMember) =>
    setStaff((current) => current && {
      ...current,
      members: member.status === 'removed'
        ? current.members.filter((m) => m.membership_id !== member.membership_id)
        : current.members.map((m) => (m.membership_id === member.membership_id ? member : m)),
    });

  const openInvite = () => {
    setInviting(true);
    setInviteEmail('');
    setInviteRole(givable.includes('reservation_agent') ? 'reservation_agent' : givable[0] ?? '');
    // A manager of one branch invites into it without choosing.
    setInviteBranches(new Set(team && staff?.branch_ids?.length === 1 ? staff.branch_ids : []));
    setError('');
  };

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (team && inviteBranches.size === 0) {
      setError(t.teamNeedsBranch);
      return;
    }
    setSaving(true);
    setError('');
    // Owners always work across the whole company.
    const branchIds = inviteRole === owner ? [] : [...inviteBranches];
    try {
      const { data } = await guard(() => api.post<{ invitation: CompanyStaff['invitations'][number]; token: string }>(
        `${base}/invitations`, { email: inviteEmail.trim(), role_key: inviteRole, branch_ids: branchIds }));
      setStaff((current) => current && {
        ...current,
        invitations: [data.invitation, ...current.invitations.filter((i) => i.email !== data.invitation.email)],
      });
      setInviting(false);
      setCopied(false);
      // The token stays in the fragment, which browsers never send to a server or in a Referer.
      setLink({ email: data.invitation.email, url: `${window.location.origin}/staff/invitation#token=${encodeURIComponent(data.token)}` });
    } catch (err) {
      setError(failure(err, t.staffSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      // Clipboard blocked: the link stays selectable in the field.
    }
  };

  const revoke = async (id: string) => {
    setBusyId(id);
    setListError('');
    try {
      await guard(() => api.delete(`${base}/invitations/${encodeURIComponent(id)}`));
      setStaff((current) => current && { ...current, invitations: current.invitations.filter((i) => i.id !== id) });
    } catch (err) {
      setListError(failure(err, t.staffSaveFailed));
    } finally {
      setBusyId(null);
    }
  };

  const setStatus = async (member: StaffMember, status: 'active' | 'suspended' | 'removed') => {
    if (status === 'removed' && !window.confirm(t.staffRemoveConfirm.replace('{name}', nameOf(member)))) return;
    setBusyId(member.membership_id);
    setListError('');
    try {
      const { data } = await guard(() => api.put<{ member: StaffMember }>(`${base}/${encodeURIComponent(member.membership_id)}/status`, { status }));
      replaceMember(data.member);
    } catch (err) {
      setListError(failure(err, t.staffSaveFailed));
    } finally {
      setBusyId(null);
    }
  };

  const openRoles = (member: StaffMember) => {
    setEditing(member);
    setChosen(new Set(member.roles));
    setError('');
  };

  const toggleRole = (key: string) =>
    setChosen((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const saveRoles = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    if (chosen.size === 0) {
      setError(t.staffNeedsRole);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await guard(() => api.put<{ member: StaffMember }>(
        `${base}/${encodeURIComponent(editing.membership_id)}/roles`, { role_keys: [...chosen] }));
      replaceMember(data.member);
      setEditing(null);
    } catch (err) {
      setError(failure(err, t.staffSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const branchNames = (ids: string[]) =>
    ids.length === 0
      ? t.staffAllBranches
      : ids.map((id) => branches?.find((b) => b.id === id)?.name ?? id).join(', ');

  const openBranches = (member: StaffMember) => {
    setScoping(member);
    setChosenBranches(new Set(member.branch_ids));
    setError('');
  };

  const toggle = (id: string) => (set: Set<string>) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const saveBranches = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!scoping || !pickable) return;
    if (team && chosenBranches.size === 0) {
      setError(t.teamNeedsBranch);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await guard(() => api.put<{ member: StaffMember }>(
        `${base}/${encodeURIComponent(scoping.membership_id)}/branches`, { branch_ids: [...chosenBranches] }));
      replaceMember(data.member);
      setScoping(null);
    } catch (err) {
      setError(failure(err, t.staffSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  // The roles offered when editing: what may be given, plus any the member already holds (the legacy one).
  const editable = editing ? [...new Set([...givable, ...editing.roles])] : [];

  const branchPicker = (chosenIds: Set<string>, onToggle: (id: string) => void) => (
    <>
      {branchesFailed && <Notice tone="danger">{t.staffBranchesLoadFailed}</Notice>}
      {!pickable && !branchesFailed && <LoadingState />}
      {pickable && (
        <fieldset className="space-y-2 rounded-lg border border-line p-3">
          {pickable.map((branch) => (
            <label key={branch.id} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="h-4 w-4 rounded border-line" checked={chosenIds.has(branch.id)} onChange={() => onToggle(branch.id)} />
              {branch.name}{branch.city ? ` · ${branch.city}` : ''}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );

  return (
    <div>
      <PageHeader
        title={team ? t.teamTitle : t.adminStaffLabel}
        description={team ? t.teamDescription : t.staffDescription}
        actions={staff && (
          <Button onClick={openInvite}>
            <UserPlus className="h-4 w-4" aria-hidden /> {t.staffInvite}
          </Button>
        )}
      />

      {listError && <Notice tone="danger" className="mb-4">{listError}</Notice>}

      <Card>
        {loading ? (
          <LoadingState />
        ) : loadFailed || !staff ? (
          <ErrorState title={t.staffLoadFailed} action={<Button variant="secondary" onClick={() => { setLoading(true); setAttempt((n) => n + 1); }}>{t.tryAgain}</Button>} />
        ) : staff.members.length === 0 ? (
          <EmptyState icon={UsersRound} title={team ? t.teamTitle : t.adminStaffLabel} description={team ? t.teamDescription : t.staffDescription} />
        ) : (
          <ul className="divide-y divide-line">
            {staff.members.map((member) => (
              <li key={member.membership_id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{nameOf(member)}</p>
                    {member.is_you && <StatusBadge tone="info">{t.staffYou}</StatusBadge>}
                    {member.status === 'suspended' && <StatusBadge tone="warning">{t.staffSuspendedLabel}</StatusBadge>}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-ink-muted">{member.email}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{member.roles.map(roleLabel).join(', ') || '—'}</p>
                  {!member.roles.includes(owner) && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="h-3 w-3" aria-hidden /> {branchNames(member.branch_ids)}
                    </p>
                  )}
                </div>
                {canChange(member) && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openRoles(member)} aria-label={`${t.staffEditRoles} ${nameOf(member)}`}>
                      <Pencil className="h-4 w-4" aria-hidden /> {t.staffEditRoles}
                    </Button>
                    {!member.roles.includes(owner) && (
                      <Button variant="ghost" size="sm" onClick={() => openBranches(member)} aria-label={`${t.staffBranches} ${nameOf(member)}`}>
                        <MapPin className="h-4 w-4" aria-hidden /> {t.staffBranches}
                      </Button>
                    )}
                    <Button variant="secondary" size="sm" loading={busyId === member.membership_id}
                      onClick={() => setStatus(member, member.status === 'active' ? 'suspended' : 'active')}
                      aria-label={`${member.status === 'active' ? t.staffSuspend : t.staffReactivate} ${nameOf(member)}`}>
                      {member.status === 'active' ? t.staffSuspend : t.staffReactivate}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-danger" disabled={busyId === member.membership_id}
                      onClick={() => setStatus(member, 'removed')} aria-label={`${t.staffRemove} ${nameOf(member)}`}>
                      {t.staffRemove}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {staff && staff.invitations.length > 0 && (
        <Card className="mt-6">
          <CardHeader title={t.staffInvitationsTitle} />
          <ul className="divide-y divide-line">
            {staff.invitations.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Mail className="h-4 w-4 text-ink-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{invitation.email}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {roleLabel(invitation.role_key)} · {t.staffInvitationExpires.replace('{date}', formatDateTime(invitation.expires_at))}
                  </p>
                  {invitation.role_key !== owner && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="h-3 w-3" aria-hidden /> {branchNames(invitation.branch_ids ?? [])}
                    </p>
                  )}
                </div>
                {(managesOwners || invitation.role_key !== owner) && (
                  <Button variant="secondary" size="sm" loading={busyId === invitation.id} onClick={() => revoke(invitation.id)}
                    aria-label={`${t.staffRevoke} ${invitation.email}`}>
                    {t.staffRevoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal isOpen={inviting} onClose={() => setInviting(false)} title={t.staffInvite}>
        <form onSubmit={invite} className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={t.staffEmail}>
            {(props) => (
              <input {...props} type="email" required maxLength={255} autoComplete="off" className={controlClass}
                value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            )}
          </Field>
          <Field label={t.staffRole}>
            {(props) => (
              <select {...props} className={controlClass} value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                {givable.map((key) => <option key={key} value={key}>{roleLabel(key)}</option>)}
              </select>
            )}
          </Field>
          {inviteRole !== owner && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">{t.staffBranches}</p>
              <p className="text-xs text-ink-muted">{team ? t.teamBranchesHint : t.staffInviteBranchesHint}</p>
              {branchPicker(inviteBranches, (id) => setInviteBranches(toggle(id)))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setInviting(false)}>{t.cancel}</Button>
            <Button type="submit" loading={saving}>{t.staffInvite}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={link !== null} onClose={() => setLink(null)} title={t.invitationLink}>
        {link && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">{link.email}</p>
            <div className="flex gap-2">
              <input className={controlClass} readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label={t.invitationLink} />
              <Button variant="secondary" onClick={copy}>
                {copied ? <Check className="h-4 w-4 text-green-600" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {copied ? t.copied : t.copy}
              </Button>
            </div>
            <p className="text-xs text-amber-700">{t.staffInvitationLinkHint}</p>
            <div className="flex justify-end">
              <Button onClick={() => setLink(null)}>{t.close}</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing ? `${t.staffEditRoles}: ${nameOf(editing)}` : ''}>
        <form onSubmit={saveRoles} className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <fieldset className="space-y-2 rounded-lg border border-line p-3">
            {editable.map((key) => (
              <label key={key} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="h-4 w-4 rounded border-line" checked={chosen.has(key)} onChange={() => toggleRole(key)} />
                {roleLabel(key)}
              </label>
            ))}
          </fieldset>
          {!managesOwners && <p className="text-xs text-ink-muted">{t.staffOwnersOnly}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>{t.cancel}</Button>
            <Button type="submit" loading={saving}>{t.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={scoping !== null} onClose={() => setScoping(null)} title={scoping ? `${t.staffBranches}: ${nameOf(scoping)}` : ''}>
        <form onSubmit={saveBranches} className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <p className="text-sm text-ink-muted">{team ? t.teamBranchesHint : t.staffBranchesHint}</p>
          {branchPicker(chosenBranches, (id) => setChosenBranches(toggle(id)))}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setScoping(null)}>{t.cancel}</Button>
            <Button type="submit" loading={saving} disabled={!pickable}>{t.save}</Button>
          </div>
        </form>
      </Modal>

      {recentSignInDialog}
    </div>
  );
}
