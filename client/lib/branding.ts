import type { CSSProperties } from 'react';

/**
 * A company's storefront branding. Only values that are checked here reach the page: colors are
 * `#rrggbb` and logos `https:` (or a site-relative path), never arbitrary CSS, so a company's
 * settings cannot inject styles or scripts into its store.
 */
export interface TenantBranding {
  name: string;
  accentColor?: string | null;
  logoUrl?: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The color if it is `#rrggbb`, lowercased; anything else is null. */
export function safeColor(value: string | null | undefined): string | null {
  const color = value?.trim();
  return color && HEX.test(color) ? color.toLowerCase() : null;
}

/** An `https:` URL or a path on this site; anything else (javascript:, data:, http:) is null. */
export function safeLogoUrl(value: string | null | undefined): string | null {
  const url = value?.trim();
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of a color against white. */
export const contrastWithWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

/** The color darkened by `amount` (0–1), for hover states. */
export function darken(hex: string, amount: number): string {
  return `#${channels(hex)
    .map((c) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * The CSS variables a storefront is styled with. White text sits on the accent (buttons, badges),
 * so an accent too light to read it on (contrast under 3:1) is not used and the default stays.
 */
export function brandingStyle(branding: TenantBranding | null | undefined): CSSProperties {
  const accent = safeColor(branding?.accentColor);
  if (!accent || contrastWithWhite(accent) < 3) return {};
  return {
    '--brand-accent': accent,
    '--brand-accent-hover': darken(accent, 0.1),
  } as CSSProperties;
}
