import MultiRentLogo from './Logo';

/** The MultiRent frame around staff sign-in and invitations: the mark, a title and one card. */
export default function AuthFrame({
  title, subtitle, children, footer,
}: { title: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="app-surface flex min-h-screen flex-1 flex-col items-center justify-center bg-canvas px-4 py-12 font-app text-ink">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <MultiRentLogo className="mb-8" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>}
        </div>
        <div className="rounded-xl border border-line bg-card p-6 shadow-sm">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-ink-muted">{footer}</div>}
      </div>
    </div>
  );
}
