import { cache } from 'react';
import { headers } from 'next/headers';
import { storefrontHost } from './storefrontHost';
import { fallbackProfile, toStorefrontProfile, type StorefrontProfile } from './storefrontProfile';

const apiUrl = (process.env.API_URL || process.env.DOTNET_API_URL)?.replace(/\/+$/, '');

/**
 * The profile of the company this request's storefront belongs to, read once per request
 * (React `cache`) by the public layout and its metadata.
 *
 * The request goes straight to the API, so it carries the store's host the way proxy.ts does for
 * the browser's calls. It is not cached across requests: the answer depends on the host, and a
 * shared cache entry could show one company's details on another's store. A slow or failing API
 * gives the neutral fallback after 3 seconds rather than holding the page.
 */
export const getStorefrontProfile = cache(async (): Promise<StorefrontProfile> => {
  if (!apiUrl) return fallbackProfile;

  const requestHeaders = new Headers({ accept: 'application/json' });
  const key = process.env.STOREFRONT_EDGE_KEY;
  const host = storefrontHost((await headers()).get('host'), {
    platformDomain: process.env.PLATFORM_DOMAIN || 'nexorarent.com',
    allowLocalhost: process.env.NODE_ENV !== 'production',
  });
  if (key && host) {
    requestHeaders.set('x-nexora-host', host);
    requestHeaders.set('x-nexora-edge-key', key);
  }

  try {
    const response = await fetch(`${apiUrl}/api/v1/storefront`, {
      headers: requestHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    return response.ok ? toStorefrontProfile(await response.json()) : fallbackProfile;
  } catch {
    return fallbackProfile;
  }
});
