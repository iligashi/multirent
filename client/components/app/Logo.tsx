import { cn } from '@/lib/utils';

/** The MultiRent mark: two overlapping rounded cards, a fleet of more than one. */
export function MultiRentMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('h-8 w-8 flex-shrink-0', className)}>
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      <rect x="7" y="9" width="11" height="14" rx="3" fill="#fff" fillOpacity=".55" />
      <rect x="14" y="9" width="11" height="14" rx="3" fill="#fff" />
    </svg>
  );
}

/** The MultiRent name with its mark. `compact` shows the mark only. */
export default function MultiRentLogo({ compact = false, suffix, className }: { compact?: boolean; suffix?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MultiRentMark />
      {compact ? (
        <span className="sr-only">MultiRent</span>
      ) : (
        <span className="text-base font-semibold tracking-tight text-ink">
          MultiRent{suffix && <span className="ml-1.5 font-normal text-ink-muted">{suffix}</span>}
        </span>
      )}
    </span>
  );
}
