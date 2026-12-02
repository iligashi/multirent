'use client';

import Link from 'next/link';
import { useLanguageStore } from '@/stores/languageStore';

export default function NotFound() {
  const { t } = useLanguageStore();

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-8xl font-semibold tracking-tight text-accent mb-4">404</h1>
        <h2 className="text-2xl font-semibold tracking-tight text-text-primary mb-3">{t.pageNotFound}</h2>
        <p className="text-text-secondary mb-8 max-w-md">
          {t.pageNotFoundDesc}
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/" className="px-6 py-3 bg-accent text-white font-semibold rounded-lg hover:bg-accent-hover transition-colors">
            {t.goHome}
          </Link>
          <Link href="/cars" className="px-6 py-3 bg-bg-tertiary text-text-primary font-semibold rounded-lg hover:bg-surface transition-colors border border-border">
            {t.browseCars}
          </Link>
        </div>
      </div>
    </div>
  );
}
