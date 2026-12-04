'use client';

import { useCallback, useMemo, useState } from 'react';
import axios from 'axios';
import api from '@/lib/api';
import Modal from '@/components/ui/Modal';
import { Button, Notice } from '@/components/app';
import { useLanguageStore } from '@/stores/languageStore';

/** What became of one id of a bulk action (ADR 20 in nexorarent-api). */
export interface BulkOutcome {
  id: string;
  ok: boolean;
  error?: string | null;
}

/** The most ids the API takes in one request. */
const MaxIds = 100;

/**
 * Sends one bulk action, `MaxIds` ids at a time. Every id is answered on its own: those the API
 * could not change come back with the reason, and the others are done.
 */
export async function runBulk(path: string, ids: string[], body: Record<string, unknown> = {}): Promise<BulkOutcome[]> {
  const outcomes: BulkOutcome[] = [];
  for (let start = 0; start < ids.length; start += MaxIds) {
    const { data } = await api.post<{ results: BulkOutcome[] }>(path, { ...body, ids: ids.slice(start, start + MaxIds) });
    outcomes.push(...data.results);
  }
  return outcomes;
}

/**
 * Which rows of the page are ticked. Only ids still on the page count, so a reload or another
 * filter never acts on rows the person can no longer see.
 */
export function useSelection(rowIds: string[]) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const selected = useMemo(() => rowIds.filter((id) => ticked.has(id)), [rowIds, ticked]);
  const allSelected = rowIds.length > 0 && selected.length === rowIds.length;

  const toggle = useCallback((id: string) => setTicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const toggleAll = useCallback(() => setTicked(allSelected ? new Set() : new Set(rowIds)), [allSelected, rowIds]);
  /** Keeps only these ids ticked: after an action, the rows that could not be changed. */
  const keep = useCallback((ids: string[]) => setTicked(new Set(ids)), []);

  return { selected, allSelected, toggle, toggleAll, keep, clear: () => keep([]) };
}

export interface BulkAction {
  label: string;
  /** Sends the action; resolves with every id's outcome. */
  run: (ids: string[]) => Promise<BulkOutcome[]>;
  variant?: 'primary' | 'secondary' | 'danger';
  /** Asked before sending, for actions that are hard to undo. */
  confirm?: string;
}

/**
 * The bar above a table while rows are ticked: how many, the actions, and what happened last.
 * After an action the rows done are unticked and those refused stay ticked, with the reason.
 */
export function BulkBar({ selection, actions, onDone }: {
  selection: ReturnType<typeof useSelection>;
  actions: BulkAction[];
  /** Called with the outcomes, to update or reload the rows. */
  onDone: (outcomes: BulkOutcome[]) => void;
}) {
  const { t } = useLanguageStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<BulkAction | null>(null);
  const [report, setReport] = useState<{ done: number; failed: BulkOutcome[] } | { error: string } | null>(null);
  const { selected } = selection;

  const send = async (action: BulkAction) => {
    setAsking(null);
    setBusy(action.label);
    setReport(null);
    try {
      const outcomes = await action.run(selected);
      const failed = outcomes.filter((outcome) => !outcome.ok);
      setReport({ done: outcomes.length - failed.length, failed });
      selection.keep(failed.map((outcome) => outcome.id));
      onDone(outcomes);
    } catch (err) {
      const message = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
      setReport({ error: message || t.bulkFailed });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5">
          <span className="mr-2 text-sm font-medium text-ink">{t.bulkSelected.replace('{count}', String(selected.length))}</span>
          {actions.map((action) => (
            <Button key={action.label} size="sm" variant={action.variant ?? 'secondary'} loading={busy === action.label}
              disabled={busy !== null} onClick={() => (action.confirm ? setAsking(action) : send(action))}>
              {action.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" disabled={busy !== null} onClick={selection.clear} className="ml-auto">{t.bulkClear}</Button>
        </div>
      )}
      {report && ('error' in report ? (
        <Notice tone="danger">{report.error}</Notice>
      ) : (
        <Notice tone={report.failed.length ? 'warning' : 'success'}
          title={t.bulkDone.replace('{done}', String(report.done))}>
          {report.failed.length > 0 && (
            <>
              {t.bulkNotDone.replace('{count}', String(report.failed.length))}
              {' '}{[...new Set(report.failed.map((outcome) => outcome.error).filter(Boolean))].join(' · ')}
            </>
          )}
        </Notice>
      ))}
      <Modal isOpen={asking !== null} onClose={() => setAsking(null)} title={asking?.label ?? ''}>
        <p className="text-sm text-ink-muted">{asking?.confirm}</p>
        <div className="flex justify-end gap-2 pt-5">
          <Button variant="secondary" onClick={() => setAsking(null)}>{t.cancel}</Button>
          <Button variant={asking?.variant ?? 'primary'} onClick={() => asking && send(asking)}>{t.confirm}</Button>
        </div>
      </Modal>
    </div>
  );
}

/** A row's tick box; clicking it never opens the row. */
export function SelectBox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <input type="checkbox" checked={checked} onChange={onChange} onClick={(e) => e.stopPropagation()} aria-label={label}
      className="h-4 w-4 cursor-pointer rounded border-line text-primary focus:ring-2 focus:ring-primary/30" />
  );
}
