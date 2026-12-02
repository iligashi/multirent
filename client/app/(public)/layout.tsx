import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ToastContainer } from '@/components/ui/Toast';
import BrandStyle from '@/components/layout/BrandStyle';

// The storefront is its company's brand, not MultiRent's.
export const metadata: Metadata = {
  // absolute: the root's "| MultiRent" template never reaches a storefront.
  title: { absolute: 'Nexora Rent a Car | Premium Car Rental in Kosovo', template: '%s | Nexora Rent a Car' },
  description: 'Premium car rental service in Drenas, Kosovo. Browse luxury, SUV, and economy vehicles. Book online with instant confirmation.',
  keywords: 'rent a car, Drenas, Kosovo, car rental, luxury cars, SUV rental, Nexora',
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
