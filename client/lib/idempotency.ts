/**
 * Idempotency-Key values for booking requests (ADR 13 in nexorarent-api). The same booking sent
 * again (a retry after a timeout, a second click, or a reload after a lost response) reuses its
 * key, so the API returns the booking it already made instead of refusing the car as taken. A
 * changed booking gets a new key, because the API refuses a key reused for different details.
 *
 * The pending key is kept in sessionStorage (this tab only) until the booking is known to have
 * been made. Only a fingerprint of the booking is stored, never the guest's details.
 */
export const IDEMPOTENCY_HEADER = 'Idempotency-Key';

interface PendingKey {
  fingerprint: string;
  key: string;
}

/** FNV-1a: enough to tell whether the booking changed, without storing what it was. */
function fingerprintOf(body: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) {
    hash ^= body.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${body.length}:${(hash >>> 0).toString(16)}`;
}

function read(storageKey: string): PendingKey | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    const value = raw ? (JSON.parse(raw) as Partial<PendingKey>) : null;
    return value && typeof value.fingerprint === 'string' && typeof value.key === 'string'
      ? { fingerprint: value.fingerprint, key: value.key }
      : null;
  } catch {
    return null;
  }
}

function write(storageKey: string, value: PendingKey | null): void {
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Storage blocked (private mode, quota): the key still lives for this page.
  }
}

export interface IdempotencyKeys {
  /** The key for this booking: the pending one when the booking is unchanged, else a new one. */
  keyFor(payload: unknown): string;
  /** Call once the booking was made, so the next booking starts with a new key. */
  settle(): void;
}

/** Keys for one booking form; `storageKey` names the form in sessionStorage. */
export function createIdempotencyKeys(storageKey: string): IdempotencyKeys {
  let pending: PendingKey | null = null;
  return {
    keyFor(payload) {
      const fingerprint = fingerprintOf(JSON.stringify(payload));
      pending ??= read(storageKey);
      if (!pending || pending.fingerprint !== fingerprint) {
        pending = { fingerprint, key: crypto.randomUUID() };
        write(storageKey, pending);
      }
      return pending.key;
    },
    settle() {
      pending = null;
      write(storageKey, null);
    },
  };
}
