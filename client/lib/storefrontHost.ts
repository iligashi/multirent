/**
 * The storefront host to pass to the API, or null to pass none.
 *
 * `{slug}.{platformDomain}` is passed as it is. In development `{slug}.localhost` stands for
 * `{slug}.{platformDomain}`, so a company's store can be opened locally without DNS changes
 * (browsers resolve *.localhost to this machine). The port is dropped. Anything else, including
 * the bare platform domain and nested subdomains, returns null.
 */
export function storefrontHost(
  hostHeader: string | null,
  options: { platformDomain: string; allowLocalhost: boolean }
): string | null {
  if (!hostHeader) return null;

  const host = hostHeader.trim().toLowerCase().replace(/:\d{1,5}$/, '').replace(/\.$/, '');
  const domain = options.platformDomain.toLowerCase();
  const slug = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

  for (const suffix of options.allowLocalhost ? [domain, 'localhost'] : [domain]) {
    if (host.endsWith(`.${suffix}`)) {
      const label = host.slice(0, -suffix.length - 1);
      return slug.test(label) ? `${label}.${domain}` : null;
    }
  }

  return null;
}
