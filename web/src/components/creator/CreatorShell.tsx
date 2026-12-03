import Link from "next/link";
import { Logo } from "@/components/Logo";

/** Page frame for the creator side and the legal pages: Espresso header, Oats page, quiet footer. */
export function CreatorShell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="bg-espresso text-espresso-ink">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 md:px-8">
          <Logo href="/" tone="light" mark={false} />
          <nav className="flex items-center gap-2 text-sm">
            {right ?? (
              <Link href="/" className="rounded-full px-3 py-2 hover:bg-white/10">
                For brands
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 md:px-8 md:py-14">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-5 py-6 text-sm text-muted md:px-8">
          <span>Kindred · Made for small Indian brands and growing creators</span>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/data-deletion" className="hover:text-ink">Delete your data</Link>
        </div>
      </footer>
    </div>
  );
}
