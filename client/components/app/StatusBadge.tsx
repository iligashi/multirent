import { cn } from '@/lib/utils';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const tones: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  info: 'bg-blue-50 text-blue-700 ring-blue-200',
  success: 'bg-green-50 text-green-700 ring-green-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-red-200',
};

/** The tone each status the API returns is shown in. Unknown statuses are neutral. */
const statusTones: Record<string, Tone> = {
  pending: 'warning',
  confirmed: 'info',
  active: 'success',
  completed: 'neutral',
  cancelled: 'danger',
  rejected: 'danger',
  expired: 'neutral',
  published: 'success',
  draft: 'neutral',
  trial: 'info',
  provisioning: 'info',
  suspended: 'warning',
  closed: 'danger',
};

export const toneOf = (status: string): Tone => statusTones[status] ?? 'neutral';

/** A small status label. Pass `tone` to choose it, or let the status pick one. */
export default function StatusBadge({
  status, tone, children, className,
}: { status?: string; tone?: Tone; children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset',
      tones[tone ?? toneOf(status ?? '')],
      className,
    )}>
      {children ?? status}
    </span>
  );
}
