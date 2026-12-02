import type { Metadata } from 'next';
import AdminShell from '@/components/admin/AdminShell';

// The admin is MultiRent's, whichever company is being worked in. It is never indexed.
export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
