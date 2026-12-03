'use client';

import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Eye, FileImage, Trash2, Upload, X } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import { Button, Notice, controlClass } from '@/components/app';
import type { DocumentScan, DocumentScanKind, DocumentScanList } from '@/types';

type Translations = ReturnType<typeof useLanguageStore.getState>['t'];

const kinds: DocumentScanKind[] = ['licence_front', 'licence_back', 'id_front', 'id_back', 'passport'];

/** The API's limit (DocumentScanRules.MaxFileBytes); checked here only to answer sooner. */
const maxFileBytes = 8 * 1024 * 1024;

function kindLabel(t: Translations, kind: DocumentScanKind): string {
  const labels: Record<DocumentScanKind, string> = {
    licence_front: t.scanKindLicenceFront,
    licence_back: t.scanKindLicenceBack,
    id_front: t.scanKindIdFront,
    id_back: t.scanKindIdBack,
    passport: t.scanKindPassport,
  };
  return labels[kind];
}

/**
 * Scans of one driver's documents (ADR 15 in nexorarent-api). Files are fetched with the staff
 * token and shown from an object URL that is revoked on close: there is no link to the file that
 * works without signing in, and every view is audited by the API.
 */
export default function DriverScans({ base, closed }: { base: string; closed: boolean }) {
  const { t } = useLanguageStore();
  const [data, setData] = useState<DocumentScanList | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<DocumentScanKind>('licence_front');
  const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let current = true;
    api
      .get<DocumentScanList>(`${base}/scans`)
      .then(({ data: list }) => {
        if (!current) return;
        setData(list);
        setLoadError('');
      })
      .catch(() => {
        if (current) setLoadError(t.scansLoadFailed);
      });
    return () => {
      current = false;
    };
  }, [base, reload, t.scansLoadFailed]);

  // Never leave a document's bytes behind in the page.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const failure = (err: unknown) =>
    (axios.isAxiosError<{ error?: string }>(err) && typeof err.response?.data?.error === 'string' ? err.response.data.error : null) ?? t.scanFailed;

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return;
    if (file.size > maxFileBytes) {
      setError(t.scanTooLarge);
      return;
    }
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);
    setBusy(true);
    setError('');
    try {
      await api.post(`${base}/scans`, form);
      if (fileInput.current) fileInput.current.value = '';
      setReload((n) => n + 1);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  };

  const view = async (scan: DocumentScan) => {
    if (preview?.id === scan.id) {
      setPreview(null);
      return;
    }
    setError('');
    try {
      const { data: blob } = await api.get<Blob>(`${base}/scans/${encodeURIComponent(scan.id)}/file`, { responseType: 'blob' });
      setPreview({ id: scan.id, url: URL.createObjectURL(blob) });
    } catch {
      setError(t.scansLoadFailed);
    }
  };

  const remove = async (scan: DocumentScan) => {
    if (!window.confirm(t.scanDeleteConfirm)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`${base}/scans/${encodeURIComponent(scan.id)}`);
      if (preview?.id === scan.id) setPreview(null);
      setReload((n) => n + 1);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 border-t border-line pt-2">
      <p className="mb-1 flex items-center gap-1.5 font-medium text-ink"><FileImage className="h-3.5 w-3.5" /> {t.scansTitle}</p>
      {loadError && <Notice tone="danger">{loadError}</Notice>}
      {data && (
        <>
          {data.scans.length === 0 && <p className="text-ink-muted">{t.scansEmpty}</p>}
          <ul className="space-y-1">
            {data.scans.map((scan) => (
              <li key={scan.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-ink">{kindLabel(t, scan.kind)}</span>
                <span className="text-ink-muted">
                  {t.scanUploadedBy.replace('{who}', scan.uploaded_by_email ?? '—').replace('{date}', formatDate(scan.created_at))}
                </span>
                <button type="button" onClick={() => view(scan)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  {preview?.id === scan.id ? <><X className="h-3 w-3" /> {t.scanHide}</> : <><Eye className="h-3 w-3" /> {t.scanView}</>}
                </button>
                <button type="button" disabled={busy} onClick={() => remove(scan)} className="inline-flex items-center gap-1 font-medium text-danger hover:underline disabled:opacity-50">
                  <Trash2 className="h-3 w-3" /> {t.scanDelete}
                </button>
                {preview?.id === scan.id && (
                  // An object URL of a private file: next/image cannot optimise it and must not cache it.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview.url} alt={kindLabel(t, scan.kind)} className="mt-1 w-full max-w-md rounded border border-line" />
                )}
              </li>
            ))}
          </ul>
          {!data.enabled && <p className="mt-1 text-ink-muted">{t.scansOff}</p>}
          {data.enabled && !closed && (
            <form onSubmit={upload} className="mt-2 flex flex-wrap items-end gap-2">
              <label className="space-y-1">
                <span className="block font-medium text-ink">{t.scanKind}</span>
                <select value={kind} onChange={(e) => setKind(e.target.value as DocumentScanKind)} className={controlClass}>
                  {kinds.map((k) => <option key={k} value={k}>{kindLabel(t, k)}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-medium text-ink">{t.scanFile}</span>
                <input ref={fileInput} type="file" required accept="image/jpeg,image/png,image/webp,image/avif" className="block text-xs" />
              </label>
              <Button type="submit" size="sm" variant="secondary" loading={busy}><Upload className="h-3.5 w-3.5" /> {t.scanUpload}</Button>
            </form>
          )}
          {data.enabled && <p className="mt-1 text-ink-muted">{t.scansHint}</p>}
        </>
      )}
      {error && <Notice tone="danger" className="mt-2">{error}</Notice>}
    </div>
  );
}
