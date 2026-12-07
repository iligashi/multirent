'use client';

import { createContext, useContext } from 'react';
import { fallbackProfile, type StorefrontProfile } from '@/lib/storefrontProfile';

const StorefrontContext = createContext<StorefrontProfile>(fallbackProfile);

/** Makes the company's profile, loaded on the server by the public layout, available to its pages. */
export default function StorefrontProvider({ profile, children }: { profile: StorefrontProfile; children: React.ReactNode }) {
  return <StorefrontContext.Provider value={profile}>{children}</StorefrontContext.Provider>;
}

/** The profile of the company whose storefront this is. */
export const useStorefront = () => useContext(StorefrontContext);
