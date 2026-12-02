import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ToastContainer } from '@/components/ui/Toast';
import BrandStyle from '@/components/layout/BrandStyle';
import { storefrontBrand } from '@/lib/brand';

// The storefront's own title: absolute, so the root's "| MultiRent" template is not added twice.
export const metadata: Metadata = {
  title: { absolute: `${storefrontBrand.name} | Car rental in Kosovo`, template: `%s | ${storefrontBrand.name}` },
  description: 'Car rental in Kosovo: economy, family, SUV and luxury cars. Book online with instant confirmation.',
  keywords: 'rent a car, Drenas, Kosovo, car rental, SUV rental, luxury cars',
};

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <BrandStyle>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <ToastContainer />
    </BrandStyle>
  );
}
