import { MultiRentMark } from '@/components/app/Logo';
import { storefrontBrand } from '@/lib/brand';
import { cn } from '@/lib/utils';

/** The storefront's mark and name (lib/brand.ts). `compact` shows the mark only. */
export default function StoreLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MultiRentMark className="h-9 w-9" />
      {compact ? (
        <span className="sr-only">{storefrontBrand.name}</span>
      ) : (
        <span className="text-lg font-semibold tracking-tight text-text-primary">{storefrontBrand.name}</span>
      )}
    </span>
  );
}
