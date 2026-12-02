import { NextResponse, type NextRequest } from 'next/server';
import { storefrontHost } from './lib/storefrontHost';

/**
 * Tells the API which store a request belongs to (docs/adr/0005-tenant-resolution.md in
 * nexorarent-api). The browser calls /api/v1 on this site, and next.config.ts forwards it to the
 * API, which sees only its own host. So this proxy passes the store's host in X-Nexora-Host,
 * together with X-Nexora-Edge-Key, a secret shared only with the API: the API believes the
 * host only with the key.
 *
 * - Values a browser sent in these headers are always removed first.
 * - Only platform subdomains ({slug}.nexorarent.com, and {slug}.localhost outside production)
 *   are passed. Any other host (the first company's current domain, localhost) gets no
 *   header, so the API serves it as the initial company, as before.
 * - Without STOREFRONT_EDGE_KEY nothing is added.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete('x-nexora-host');
  headers.delete('x-nexora-edge-key');

  const key = process.env.STOREFRONT_EDGE_KEY;
  const host = storefrontHost(request.headers.get('host'), {
    platformDomain: process.env.PLATFORM_DOMAIN || 'nexorarent.com',
    allowLocalhost: process.env.NODE_ENV !== 'production',
  });
  if (key && host) {
    headers.set('x-nexora-host', host);
    headers.set('x-nexora-edge-key', key);
  }

  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: '/api/v1/:path*',
};
