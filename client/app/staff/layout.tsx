import type { Metadata } from 'next';

// Staff sign-in and invitations are MultiRent's, not a company storefront's. Never indexed.
export const metadata: Metadata = {
  title: 'Staff sign-in',
  robots: { index: false, follow: false },
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return children;
}
