'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, Car, CalendarDays, Users, TrendingUp,
  FileText, Mail, Settings, ChevronsLeft, ChevronsRight,
  LogOut, Menu, X, Star, Wrench, DollarSign, Award,
  MessageSquare, Truck, Gauge, Building2, ShieldCheck, KeyRound, ScrollText, LifeBuoy, UsersRound, MapPin, CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import { selectBranchScoped, useStaffAccessStore } from '@/stores/staffAccessStore';
import SupportBanner from '@/components/admin/SupportBanner';
import BillingBanner from '@/components/admin/BillingBanner';
import { LoadingState, MultiRentLogo, MultiRentMark } from '@/components/app';
import type { StaffCompany } from '@/types';

const platformHome = '/admin/platform';
const auditPage = '/admin/platform/audit';
const staffPage = '/admin/platform/staff';
/** The user's own sign-in settings: open to every staff user, with or without a company. */
const securityPage = '/admin/security';

type Translations = ReturnType<typeof useLanguageStore.getState>['t'];
type NavItem = { href: string; icon: LucideIcon; labelKey: keyof Translations };

/** A company's admin. Shown for the company the user works in, or the support session's. */
const companyNav: NavItem[] = [
  { href: '/admin', icon: LayoutDashboard, labelKey: 'adminDashboardLabel' },
  { href: '/admin/reservations', icon: CalendarDays, labelKey: 'adminReservationsLabel' },
  { href: '/admin/cars', icon: Car, labelKey: 'adminCarsLabel' },
  { href: '/admin/branches', icon: MapPin, labelKey: 'adminBranchesLabel' },
  { href: '/admin/customers', icon: Users, labelKey: 'adminCustomersLabel' },
  { href: '/admin/deliveries', icon: Truck, labelKey: 'adminDeliveriesLabel' },
  { href: '/admin/maintenance', icon: Wrench, labelKey: 'adminMaintenanceLabel' },
  { href: '/admin/revenue', icon: TrendingUp, labelKey: 'adminRevenueLabel' },
  { href: '/admin/expenses', icon: DollarSign, labelKey: 'adminExpensesLabel' },
  { href: '/admin/pricing', icon: Gauge, labelKey: 'adminPricingLabel' },
  { href: '/admin/loyalty', icon: Award, labelKey: 'adminLoyaltyLabel' },
  { href: '/admin/reviews', icon: Star, labelKey: 'adminReviewsLabel' },
  { href: '/admin/notifications', icon: MessageSquare, labelKey: 'adminNotificationsLabel' },
  { href: '/admin/messages', icon: Mail, labelKey: 'adminMessagesLabel' },
  { href: '/admin/blog', icon: FileText, labelKey: 'adminBlogLabel' },
  { href: '/admin/settings', icon: Settings, labelKey: 'adminSettingsLabel' },
];

/** The pages open to staff limited to some branches (ADR 18); the first is where they land. */
const branchAwarePages = ['/admin', '/admin/reservations', '/admin/cars', '/admin/branches', '/admin/deliveries'];

/** The dashboard is `/admin` itself; every other page also covers the pages below it. */
const onPage = (pathname: string, page: string) =>
  page === '/admin' ? pathname === page : pathname === page || pathname.startsWith(`${page}/`);

const roleKeys: Record<StaffCompany['role'], keyof Translations> = {
  owner: 'roleOwner',
  manager: 'roleManager',
  staff: 'roleStaff',
  driver: 'roleDriver',
};

/**
 * The MultiRent admin frame: the company's admin and platform administration as separate groups,
 * the company switcher, and the support session indicator. What each group shows follows what the
 * API says the user may do; the API still checks every request.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { staffUser: user, isLoading, fetchStaffUser, staffLogout } = useAuthStore();
  const { t } = useLanguageStore();
  const router = useRouter();
  const pathname = usePathname();
  const {
    companies, platformPermissions, companyId, supportSession, loaded, fetchAccess, selectCompany, endSupport, clearSupport, reset,
  } = useStaffAccessStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetchStaffUser();
  }, [fetchStaffUser]);

  useEffect(() => {
    if (user) fetchAccess();
  }, [user, fetchAccess]);

  const canUsePlatform = platformPermissions.includes('platform.tenants.read');
  const canReadAudit = platformPermissions.includes('platform.audit.read');
  const canManageStaff = platformPermissions.includes('platform.staff.grant');
  // In a support session the company is the session's, never one of the user's own.
  const company = useMemo<StaffCompany | null>(() => (supportSession
    ? { id: supportSession.tenant_id, slug: supportSession.tenant_slug, name: supportSession.tenant_name, status: 'active', role: 'staff' }
    : companies.find((c) => c.id === companyId) ?? null), [supportSession, companies, companyId]);
  // Owners and administrators see who from the platform opened a support session on their company.
  // Staff limited to some branches (ADR 18) reach only the pages the API opens to them; the
  // others would answer 403. A support session always covers the whole company.
  const scoped = selectBranchScoped({ companies, companyId, supportSession });
  // What the user's roles allow in this company (from /auth/staff/access); the API checks each request.
  const permissions = company?.permissions ?? [];
  const canSeeStaff = !scoped && !supportSession && permissions.includes('staff.manage');
  const canSeeSupportAccess = !scoped && !supportSession && permissions.includes('support_sessions.view');
  // Owners manage MultiRent's bill and administrators see it (billing.view, ADR 24); never in a support session.
  const canSeeBilling = !scoped && !supportSession && permissions.includes('billing.view');
  // A branch manager runs their own team on the Staff page (ADR 23), scoped or not: the same rule
  // the page uses to pick /admin/team.
  const canManageTeam = !supportSession && !permissions.includes('staff.manage') && permissions.includes('staff.branch.manage');
  const scopedPages = canManageTeam ? [...branchAwarePages, '/admin/staff'] : branchAwarePages;
  const onPlatformPage = pathname.startsWith(platformHome);
  const onCompanylessPage = onPlatformPage || pathname.startsWith(securityPage);
  const offScope = scoped && !onCompanylessPage && !scopedPages.some((page) => onPage(pathname, page));

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/staff/login');
    } else if (loaded && !company && canUsePlatform && !onCompanylessPage) {
      // A platform-only user has no company admin to show.
      router.replace(platformHome);
    } else if (offScope) {
      router.replace(branchAwarePages[0]);
    }
  }, [user, isLoading, loaded, company, canUsePlatform, onCompanylessPage, offScope, router]);

  // The mobile drawer closes on navigation and on Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const signOut = async () => {
    await endSupport();
    staffLogout();
    reset();
    router.push('/staff/login');
  };

  const leaveSupport = useCallback(() => {
    clearSupport();
    router.replace(platformHome);
  }, [clearSupport, router]);

  const endSupportSession = async () => {
    await endSupport();
    router.replace(platformHome);
  };

  if (isLoading || (user && !loaded)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas font-app">
        <LoadingState />
      </div>
    );
  }

  if (!user) return null;

  // Signed in, but neither a company's admin nor platform staff (for example a driver).
  if (!company && !canUsePlatform) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6 text-center font-app">
        <MultiRentLogo />
        <p className="max-w-sm text-sm text-ink-muted">{t.noAdminAccess}</p>
        <button onClick={signOut} className="text-sm font-medium text-primary hover:underline">{t.logout}</button>
      </div>
    );
  }

  // Wait for the redirect instead of showing a company page without a company, or one out of scope.
  if ((!company && !onCompanylessPage) || offScope) return null;

  const companyItems: NavItem[] = [
    ...(company ? companyNav.filter((item) => !scoped || branchAwarePages.includes(item.href)) : []),
    // Owners and administrators (staff.manage); never in a support session, which the API refuses too.
    ...(canSeeStaff ? [{ href: '/admin/staff', icon: UsersRound, labelKey: 'adminStaffLabel' as const }] : []),
    ...(canManageTeam ? [{ href: '/admin/staff', icon: UsersRound, labelKey: 'teamTitle' as const }] : []),
    ...(canSeeSupportAccess ? [{ href: '/admin/support-access', icon: ShieldCheck, labelKey: 'supportAccessTitle' as const }] : []),
    ...(canSeeBilling ? [{ href: '/admin/billing', icon: CreditCard, labelKey: 'adminBillingLabel' as const }] : []),
  ];
  const platformItems: NavItem[] = canUsePlatform
    ? [
        { href: platformHome, icon: Building2, labelKey: 'adminCompaniesLabel' },
        ...(canReadAudit ? [{ href: auditPage, icon: ScrollText, labelKey: 'auditLogTitle' as const }] : []),
        ...(canManageStaff ? [{ href: staffPage, icon: UsersRound, labelKey: 'platformStaffTitle' as const }] : []),
      ]
    : [];
  const accountItems: NavItem[] = [{ href: securityPage, icon: KeyRound, labelKey: 'mfaTitle' }];

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    if (href === platformHome) return onPlatformPage && !pathname.startsWith(auditPage) && !pathname.startsWith(staffPage);
    return pathname.startsWith(href);
  };

  const allItems = [...companyItems, ...platformItems, ...accountItems];
  const current = allItems
    .filter((item) => isActive(item.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const section = onPlatformPage ? t.navGroupPlatform : pathname.startsWith(securityPage) ? t.navGroupAccount : company?.name;
  const role = supportSession ? t.supportSessionBadge : company ? t[roleKeys[company.role]] : t.rolePlatform;

  const group = (label: string | undefined, items: NavItem[], tone: 'company' | 'platform' | 'account') =>
    items.length > 0 && (
      <div className="space-y-0.5">
        {label && !collapsed && (
          <p className={cn(
            'truncate px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider',
            tone === 'platform' ? 'text-primary' : 'text-slate-400',
          )}>
            {label}
          </p>
        )}
        {label && collapsed && <div className="mx-3 my-3 border-t border-line" />}
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? t[item.labelKey] : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active ? 'bg-primary-soft text-primary' : 'text-slate-600 hover:bg-slate-100 hover:text-ink',
                collapsed && 'justify-center px-0',
              )}
            >
              <item.icon className="h-[18px] w-[18px] flex-shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">{t[item.labelKey]}</span>}
            </Link>
          );
        })}
      </div>
    );

  return (
    <div className="app-surface flex min-h-screen bg-canvas font-app text-ink">
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
      )}

      <aside
        aria-label="Admin"
        className={cn(
          'fixed left-0 top-0 z-50 flex h-full flex-col border-r border-line bg-card transition-all duration-200',
          collapsed ? 'lg:w-[72px]' : 'lg:w-[260px]',
          'w-[260px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className={cn('flex h-16 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
          <Link href={company ? '/admin' : platformHome} aria-label="MultiRent">
            {collapsed ? <MultiRentMark /> : <MultiRentLogo />}
          </Link>
          <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label={t.closeNavigation}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* The company being worked in: chosen here when the user has more than one. */}
        {company && !collapsed && (
          <div className="border-b border-line p-3">
            {supportSession ? (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <LifeBuoy className="h-4 w-4 flex-shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide">{t.supportSessionBadge}</p>
                  <p className="truncate font-medium">{company.name}</p>
                </div>
              </div>
            ) : companies.length > 1 ? (
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t.companyLabel}</span>
                <select
                  value={companyId ?? ''}
                  onChange={(e) => selectCompany(e.target.value)}
                  className="w-full rounded-lg border border-line bg-card px-2.5 py-2 text-sm font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg px-1 py-1">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-700">
                  {company.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{company.name}</p>
                  <p className="text-xs text-ink-muted">{role}</p>
                </div>
              </div>
            )}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
          {group(company ? t.navGroupCompany : undefined, companyItems, 'company')}
          {group(t.platformAdminLabel, platformItems, 'platform')}
          {group(t.navGroupAccount, accountItems, 'account')}
        </nav>

        <div className="hidden border-t border-line p-3 lg:block">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-muted transition-colors hover:bg-slate-100"
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" aria-label={t.openNavigation} /> : <><ChevronsLeft className="h-4 w-4" aria-hidden /><span>{t.collapse}</span></>}
          </button>
        </div>
      </aside>

      <div className={cn('min-w-0 flex-1 transition-all duration-200', collapsed ? 'lg:ml-[72px]' : 'lg:ml-[260px]')}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-card/95 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label={t.openNavigation}>
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              {section && <span className="hidden truncate text-ink-muted sm:inline">{section}</span>}
              {section && current && <span className="hidden text-slate-300 sm:inline">/</span>}
              {current && <span className="truncate font-medium text-ink">{t[current.labelKey]}</span>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {supportSession && (
              <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200 md:inline-flex">
                <LifeBuoy className="h-3.5 w-3.5" aria-hidden />
                {t.supportSessionBadge}
              </span>
            )}
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white" aria-hidden>
                {user.first_name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-medium text-ink">{user.first_name} {user.last_name}</p>
                <p className="text-xs text-ink-muted">{role}</p>
              </div>
              <button onClick={signOut} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-danger" title={t.logout} aria-label={t.logout}>
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {supportSession && <SupportBanner session={supportSession} onEnd={endSupportSession} onExpired={leaveSupport} />}
        {company && !onCompanylessPage && <BillingBanner companyId={company.id} isOwner={canSeeBilling} />}

        {/* Keyed by company: switching companies or opening a support session remounts the page, so it loads that company's data. */}
        <main key={supportSession ? `support:${supportSession.id}` : companyId ?? 'platform'} className="mx-auto w-full max-w-[1400px] p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
