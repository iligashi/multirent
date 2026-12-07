'use client';

import { MultiRentMark } from '@/components/app/Logo';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import { cn } from '@/lib/utils';

/** The storefront's mark and its company's name. `compact` shows the mark only. */
export default function StoreLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { name } = useStorefront();
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MultiRentMark className="h-9 w-9" />
      {compact ? (
        <span className="sr-only">{name}</span>
      ) : (
        <span className="text-lg font-semibold tracking-tight text-text-primary">{name}</span>
      )}
    </span>
  );
}
