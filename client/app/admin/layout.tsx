'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/stores/authStore';
import {
  LayoutDashboard, Car, CalendarDays, Users, TrendingUp,
  FileText, Mail, Settings, ChevronLeft, ChevronRight,
  Bell, LogOut, Menu, Star, Wrench, DollarSign, Award,
  MessageSquare, Truck, Gauge, Building2, ShieldCheck, KeyRound, ScrollText
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import { useStaffAccessStore } from '@/stores/staffAccessStore';
import SupportBanner from '@/components/admin/SupportBanner';
import type { StaffCompany } from '@/types';

const platformHome = '/admin/platform';
const auditPage = '/admin/platform/audit';
/** The user's own sign-in settings: open to every staff user, with or without a company. */
const securityPage = '/admin/security';

const navItemDefs = [
  { href: '/admin', icon: LayoutDashboard, labelKey: 'adminDashboardLabel' as const },
  { href: '/admin/cars', icon: Car, labelKey: 'adminCarsLabel' as const },
  { href: '/admin/reservations', icon: CalendarDays, labelKey: 'adminReservationsLabel' as const },
  { href: '/admin/customers', icon: Users, labelKey: 'adminCustomersLabel' as const },
  { href: '/admin/revenue', icon: TrendingUp, labelKey: 'adminRevenueLabel' as const },
  { href: '/admin/reviews', icon: Star, labelKey: 'adminReviewsLabel' as const },
  { href: '/admin/expenses', icon: DollarSign, labelKey: 'adminExpensesLabel' as const },
  { href: '/admin/maintenance', icon: Wrench, labelKey: 'adminMaintenanceLabel' as const },
  { href: '/admin/pricing', icon: Gauge, labelKey: 'adminPricingLabel' as const },
  { href: '/admin/loyalty', icon: Award, labelKey: 'adminLoyaltyLabel' as const },
  { href: '/admin/notifications', icon: MessageSquare, labelKey: 'adminNotificationsLabel' as const },
  { href: '/admin/deliveries', icon: Truck, labelKey: 'adminDeliveriesLabel' as const },
  { href: '/admin/blog', icon: FileText, labelKey: 'adminBlogLabel' as const },
  { href: '/admin/messages', icon: Mail, labelKey: 'adminMessagesLabel' as const },
  { href: '/admin/settings', icon: Settings, labelKey: 'adminSettingsLabel' as const },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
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
  // In a support session the company is the session's, never one of the user's own.
  const company = useMemo<StaffCompany | null>(() => (supportSession
    ? { id: supportSession.tenant_id, slug: supportSession.tenant_slug, name: supportSession.tenant_name, status: 'active', role: 'staff' }
    : companies.find((c) => c.id === companyId) ?? null), [supportSession, companies, companyId]);
  // Owners and administrators see who from the platform opened a support session on their company.
  const canSeeSupportAccess = !supportSession && (company?.role === 'owner' || company?.role === 'manager');
  const onPlatformPage = pathname.startsWith(platformHome);
  const onCompanylessPage = onPlatformPage || pathname.startsWith(securityPage);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/staff/login');
    } else if (loaded && !company && canUsePlatform && !onCompanylessPage) {
      // A platform-only user has no company admin to show.
      router.replace(platformHome);
    }
  }, [user, isLoading, loaded, company, canUsePlatform, onCompanylessPage, router]);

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
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#FF4D30] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  // Signed in, but neither a company's admin nor platform staff (for example a driver).
  if (!company && !canUsePlatform) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-gray-700">{t.noAdminAccess}</p>
        <button onClick={signOut} className="text-sm font-medium text-[#FF4D30] hover:underline">{t.logout}</button>
      </div>
    );
  }

  // Wait for the redirect instead of showing a company page without a company.
  if (!company && !onCompanylessPage) return null;

  const navItems = [
    ...(company ? navItemDefs : []),
    ...(canSeeSupportAccess ? [{ href: '/admin/support-access', icon: ShieldCheck, labelKey: 'supportAccessTitle' as const }] : []),
    ...(canUsePlatform ? [{ href: platformHome, icon: Building2, labelKey: 'adminCompaniesLabel' as const }] : []),
    ...(canUsePlatform && canReadAudit ? [{ href: auditPage, icon: ScrollText, labelKey: 'auditLogTitle' as const }] : []),
    { href: securityPage, icon: KeyRound, labelKey: 'mfaTitle' as const },
  ];

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    if (href === platformHome) return onPlatformPage && !pathname.startsWith(auditPage);
    return pathname.startsWith(href);
  };

  const breadcrumbs = pathname.split('/').filter(Boolean).map((seg, i, arr) => ({
    label: seg.charAt(0).toUpperCase() + seg.slice(1),
    href: '/' + arr.slice(0, i + 1).join('/'),
  }));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-gray-900 flex">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        'fixed top-0 left-0 h-full bg-white border-r border-gray-200 z-50 transition-all duration-300 flex flex-col',
        collapsed ? 'w-[70px]' : 'w-[260px]',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}>
        {/* Logo */}
        <div className="h-16 flex items-center px-5 border-b border-gray-100">
          {!collapsed && (
            <Link href="/admin" className="font-outfit font-bold text-xl text-gray-900">
              Nexora<span className="text-[#FF4D30]">Admin</span>
            </Link>
          )}
          {collapsed && (
            <Link href="/admin" className="font-outfit font-bold text-xl text-[#FF4D30] mx-auto">N</Link>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive(item.href)
                  ? 'bg-[#FF4D30] text-white'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span>{t[item.labelKey]}</span>}
            </Link>
          ))}
        </nav>

        {/* Collapse toggle */}
        <div className="p-3 border-t border-gray-100 hidden lg:block">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span>{t.collapse}</span></>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className={cn('flex-1 transition-all duration-300', collapsed ? 'lg:ml-[70px]' : 'lg:ml-[260px]')}>
        {/* Top header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden text-gray-600">
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-sm text-gray-500">
              {breadcrumbs.map((b, i) => (
                <span key={b.href} className="flex items-center gap-2">
                  {i > 0 && <span>/</span>}
                  <Link href={b.href} className={cn(i === breadcrumbs.length - 1 ? 'text-gray-900 font-medium' : 'hover:text-gray-700')}>
                    {b.label}
                  </Link>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!supportSession && companies.length > 1 ? (
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <Building2 className="w-4 h-4" aria-hidden />
                <span className="sr-only">{t.companyLabel}</span>
                <select
                  value={companyId ?? ''}
                  onChange={(e) => selectCompany(e.target.value)}
                  className="max-w-[200px] rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#FF4D30]/30"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            ) : company ? (
              <span className="hidden md:flex items-center gap-2 text-sm text-gray-600">
                <Building2 className="w-4 h-4" aria-hidden />
                {company.name}
              </span>
            ) : null}
            <button className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-[#FF4D30] rounded-full" />
            </button>
            <div className="h-6 w-px bg-gray-200" />
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#FF4D30] flex items-center justify-center text-white text-sm font-semibold">
                {user.first_name[0]}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-gray-900">{user.first_name} {user.last_name}</p>
                <p className="text-xs text-gray-500 capitalize">{supportSession ? t.supportAccess : company?.role ?? 'platform'}</p>
              </div>
              <button onClick={signOut} className="p-2 text-gray-400 hover:text-red-500 transition-colors" title={t.logout}>
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {supportSession && <SupportBanner session={supportSession} onEnd={endSupportSession} onExpired={leaveSupport} />}

        {/* Page content */}
        {/* Keyed by company: switching companies or opening a support session remounts the page, so it loads that company's data. */}
        <main key={supportSession ? `support:${supportSession.id}` : companyId ?? 'platform'} className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
