'use client';

import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SelectBox, type useSelection } from '@/components/admin/BulkActions';
import { useLanguageStore } from '@/stores/languageStore';

interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  /** Tick boxes for bulk actions: the selection, and each row's id and name (for screen readers). */
  selection?: { state: ReturnType<typeof useSelection>; rowId: (row: T) => string; rowLabel: (row: T) => string };
}

/** A MultiRent table: sticky-looking header, quiet rows, an empty state with an icon. */
export default function DataTable<T>({
  columns, data, loading, emptyMessage = 'No data found', onRowClick, selection,
}: DataTableProps<T>) {
  const { t } = useLanguageStore();
  const span = columns.length + (selection ? 1 : 0);
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-line bg-slate-50/80">
              {selection && (
                <th scope="col" className="w-10 px-5 py-3">
                  <SelectBox checked={selection.state.allSelected} onChange={selection.state.toggleAll} label={t.bulkSelectAll} />
                </th>
              )}
              {columns.map((col) => (
                <th key={col.key} scope="col" className={cn('whitespace-nowrap px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted', col.className)}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              [...Array(5)].map((_, i) => (
                <tr key={i}>
                  {selection && <td className="px-5 py-4" />}
                  {columns.map((col) => (
                    <td key={col.key} className="px-5 py-4">
                      <div className="h-4 animate-pulse rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={span} className="px-5 py-14 text-center">
                  <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-ink-muted">
                    <Inbox className="h-5 w-5" aria-hidden />
                  </span>
                  <p className="text-sm text-ink-muted">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              data.map((row, i) => (
                <tr
                  key={selection ? selection.rowId(row) : i}
                  onClick={() => onRowClick?.(row)}
                  className={cn('transition-colors hover:bg-slate-50', onRowClick && 'cursor-pointer')}
                >
                  {selection && (
                    <td className="w-10 px-5 py-3.5">
                      <SelectBox checked={selection.state.selected.includes(selection.rowId(row))}
                        onChange={() => selection.state.toggle(selection.rowId(row))} label={selection.rowLabel(row)} />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-5 py-3.5 text-sm text-slate-700', col.className)}>
                      {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
