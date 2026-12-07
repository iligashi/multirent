import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ToastContainer } from '@/components/ui/Toast';
import BrandStyle from '@/components/layout/BrandStyle';
import StorefrontProvider from '@/components/layout/StorefrontProvider';
import { getStorefrontProfile } from '@/lib/storefront.server';

// The store's own title, from its company's profile: absolute, so the root's "| MultiRent"
// template is not added twice.
export async function generateMetadata(): Promise<Metadata> {
  const profile = await getStorefrontProfile();
  const where = profile.contact.city ? ` in ${profile.contact.city}` : '';
  return {
    title: { absolute: `${profile.name} | Car rental${where}`, template: `%s | ${profile.name}` },
    description: profile.tagline ?? `Rent a car from ${profile.name}${where}. Book online with instant confirmation.`,
    openGraph: { siteName: profile.name },
  };
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const profile = await getStorefrontProfile();
  return (
    <StorefrontProvider profile={profile}>
      <BrandStyle>
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <ToastContainer />
      </BrandStyle>
    </StorefrontProvider>
  );
}
