/**
 * Idempotency-Key values for booking requests (ADR 13 in nexorarent-api). The same booking sent
 * again (a retry after a timeout, a second click) reuses its key, so the API returns the booking
 * it already made instead of refusing the car as taken. A changed booking gets a new key, because
 * the API refuses a key reused for different details.
 */
export function createIdempotencyKeys(): (payload: unknown) => string {
  let last: { body: string; key: string } | null = null;
  return (payload) => {
    const body = JSON.stringify(payload);
    if (!last || last.body !== body) {
      last = { body, key: crypto.randomUUID() };
    }
    return last.key;
  };
}

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
