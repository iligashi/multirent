'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import type { BillingStandingValue } from '@/types';

const changedEvent = 'billing-changed';

/** Tells the banner to look again, after the billing page changed something. */
export const billingChanged = () => window.dispatchEvent(new Event(changedEvent));

/**
 * Shown to every staff member of a company whose MultiRent bill is overdue (ADR 21 in
 * nexorarent-api): a warning during the grace period, then that online bookings are paused.
 * Owners get a link to billing; everyone else is asked to tell the owner.
 */
export default function BillingBanner({ companyId, isOwner }: { companyId: string; isOwner: boolean }) {
  const { t } = useLanguageStore();
  const [standing, setStanding] = useState<{ value: BillingStandingValue; days: number | null } | null>(null);

  useEffect(() => {
    let current = true;
    const load = async () => {
      try {
        const { data } = await api.get<{ standing: BillingStandingValue; grace_days_left: number | null }>('/admin/billing/standing');
        if (current) setStanding({ value: data.standing, days: data.grace_days_left });
      } catch {
        // The banner is a reminder only; the billing page shows any error.
        if (current) setStanding(null);
      }
    };
    load();
    window.addEventListener(changedEvent, load);
    return () => {
      current = false;
      window.removeEventListener(changedEvent, load);
    };
  }, [companyId]);

  if (!standing || standing.value === 'ok') return null;
  const paused = standing.value === 'bookings_paused';

  return (
    <div role="status" className={cn(
      'flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-sm lg:px-6',
      paused ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900',
    )}>
      <AlertTriangle className="h-4 w-4 flex-shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">
        {paused ? t.billingPausedBanner : t.billingGraceBanner.replace('{days}', String(standing.days ?? 0))}
      </span>
      {isOwner
        ? <Link href="/admin/billing" className="rounded-lg border border-current/20 bg-white px-3 py-1 text-xs font-medium hover:opacity-80">{t.billingBannerAction}</Link>
        : <span className="text-xs">{t.billingAskOwner}</span>}
    </div>
  );
}
