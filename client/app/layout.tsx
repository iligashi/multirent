import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// The MultiRent interface font (admin, staff sign-in), self-hosted by next/font. Storefronts
// keep their own fonts.
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });

// The platform's name is the default. The storefront layout sets its company's metadata.
export const metadata: Metadata = {
  title: { default: "MultiRent", template: "%s | MultiRent" },
  description: "MultiRent: rental management for car rental companies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-dm">{children}</body>
    </html>
  );
}
