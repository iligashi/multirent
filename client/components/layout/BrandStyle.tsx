import { brandingStyle, type TenantBranding } from '@/lib/branding';

/**
 * Applies a company's branding to its storefront as CSS variables (see lib/branding.ts). Without
 * branding the defaults in globals.css apply. `display: contents` keeps the page layout as it is;
 * the variables still reach every element inside.
 */
export default function BrandStyle({ branding, children }: { branding?: TenantBranding | null; children: React.ReactNode }) {
  return <div className="contents" style={brandingStyle(branding)}>{children}</div>;
}
