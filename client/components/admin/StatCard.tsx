'use client';

import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  trend?: number;
  /** The icon's color; its tile is a tint of it. */
  color?: string;
}

/** A headline number on a MultiRent dashboard. */
export default function StatCard({ label, value, icon: Icon, trend, color = '#2563EB' }: StatCardProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-card p-5 shadow-sm">
      <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} aria-hidden />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-muted">{label}</p>
          <p className="mt-2 truncate text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
          {trend !== undefined && (
            <p className={cn('mt-2 flex items-center gap-1 text-xs font-medium', trend >= 0 ? 'text-ok' : 'text-danger')}>
              {trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden />}
              {Math.abs(trend)}% vs last month
            </p>
          )}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}14` }}>
          <Icon className="h-5 w-5" style={{ color }} aria-hidden />
        </div>
      </div>
    </div>
  );
}
