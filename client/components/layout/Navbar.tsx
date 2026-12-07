'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Phone, ChevronDown, Globe, Star, CalendarCheck, LogOut } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import StoreLogo from '@/components/ui/Logo';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import { telHref } from '@/lib/storefrontProfile';
import { cn } from '@/lib/utils';
import api from '@/lib/api';

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const { lang, setLang, t } = useLanguageStore();
  const { contact } = useStorefront();
  const phoneHref = telHref(contact.phone);
  // The balance of the signed-in customer; null while signed out or not loaded.
  const [loyalty, setLoyalty] = useState<{ userId: string; points: number } | null>(null);
  const loyaltyPoints = user && loyalty?.userId === user.id ? loyalty.points : null;

  const navLinks = [
    { href: '/', label: t.home },
    { href: '/cars', label: t.garage },
    { href: '/about', label: t.aboutUs },
    { href: '/blog', label: t.blog },
    { href: '/contact', label: t.contact },
  ];

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!user) return;
    api.get('/auth/me/loyalty').then(({ data }) => setLoyalty({ userId: user.id, points: data.points_balance })).catch(() => {});
  }, [user]);

  // The mobile menu closes on Escape.
  useEffect(() => {
    if (!mobileOpen && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMobileOpen(false); setMenuOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, menuOpen]);

  const toggleLang = () => setLang(lang === 'en' ? 'sq' : 'en');
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 border-b transition-all duration-200',
        scrolled || mobileOpen ? 'border-border bg-white/90 shadow-sm backdrop-blur-xl' : 'border-transparent bg-white/70 backdrop-blur',
      )}
    >
      <nav className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6" aria-label="Main">
        <Link href="/" className="flex items-center" onClick={() => setMobileOpen(false)}>
          <StoreLogo />
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive(link.href) ? 'bg-accent/10 text-accent' : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary',
              )}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {phoneHref && (
            <a href={phoneHref} className="mr-1 hidden items-center gap-2 text-sm text-text-secondary transition-colors hover:text-text-primary xl:flex">
              <Phone className="h-4 w-4" aria-hidden />
              {contact.phone}
            </a>
          )}
          <button
            onClick={toggleLang}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold uppercase text-text-secondary transition-colors hover:bg-bg-tertiary hover:text-text-primary"
            title={lang === 'en' ? 'Shqip' : 'English'}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden />
            {lang === 'en' ? 'SQ' : 'EN'}
          </button>

          {user ? (
            <div className="relative" onMouseLeave={() => setMenuOpen(false)}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                onMouseEnter={() => setMenuOpen(true)}
                aria-expanded={menuOpen}
               
                className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-text-primary transition-colors hover:bg-bg-tertiary"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white" aria-hidden>
                  {user.first_name.charAt(0).toUpperCase()}
                </span>
                {user.first_name}
                {loyaltyPoints !== null && (
                  <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                    <Star className="h-3 w-3 fill-current" aria-hidden />{loyaltyPoints}
                  </span>
                )}
                <ChevronDown className="h-4 w-4 text-text-muted" aria-hidden />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full w-52 pt-2">
                  <div className="rounded-xl border border-border bg-white py-1.5 shadow-lg">
                    <Link href="/my-bookings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3.5 py-2 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary">
                      <CalendarCheck className="h-4 w-4" aria-hidden />{t.myBookings}
                    </Link>
                    <button onClick={() => { setMenuOpen(false); logout(); }} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary">
                      <LogOut className="h-4 w-4" aria-hidden />{t.logout}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link href="/auth/login" className="flex h-9 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-tertiary hover:text-text-primary">
              {t.login}
            </Link>
          )}
          <Link
            href="/reserve"
            className="flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            {t.reserveNow}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button onClick={toggleLang} className="flex h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold uppercase text-text-secondary">
            <Globe className="h-3.5 w-3.5" aria-hidden />
            {lang === 'en' ? 'SQ' : 'EN'}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.closeNavigation : t.openNavigation}
            className="rounded-lg p-2 text-text-primary hover:bg-bg-tertiary"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-border bg-white lg:hidden">
          <div className="flex flex-col gap-1 px-4 py-4">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-base font-medium',
                  isActive(link.href) ? 'bg-accent/10 text-accent' : 'text-text-secondary hover:bg-bg-tertiary',
                )}
              >
                {link.label}
              </Link>
            ))}
            <hr className="my-2 border-border" />
            {user ? (
              <>
                {loyaltyPoints !== null && (
                  <p className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-amber-700">
                    <Star className="h-4 w-4 fill-current" aria-hidden />
                    {loyaltyPoints} {lang === 'sq' ? 'pikë' : 'pts'}
                  </p>
                )}
                <Link href="/my-bookings" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-text-secondary hover:bg-bg-tertiary">{t.myBookings}</Link>
                <button onClick={() => { logout(); setMobileOpen(false); }} className="rounded-lg px-3 py-2.5 text-left text-text-secondary hover:bg-bg-tertiary">{t.logout}</button>
              </>
            ) : (
              <Link href="/auth/login" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-text-secondary hover:bg-bg-tertiary">{t.login}</Link>
            )}
            {phoneHref && (
              <a href={phoneHref} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-text-secondary hover:bg-bg-tertiary">
                <Phone className="h-4 w-4" aria-hidden />{contact.phone}
              </a>
            )}
            <Link href="/reserve" onClick={() => setMobileOpen(false)} className="mt-2 rounded-lg bg-accent py-3 text-center font-semibold text-white">
              {t.reserveNow}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
