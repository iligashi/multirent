'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Shared look for text inputs, selects and textareas on MultiRent surfaces. */
export const controlClass =
  'w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink placeholder:text-slate-400 ' +
  'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50 disabled:text-ink-muted';

/**
 * A labelled form control. `children` receives the props to put on the control, so the label,
 * hint and error are tied to it for screen readers.
 */
export default function Field({
  label, hint, error, className, children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}
