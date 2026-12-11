import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BackLink } from "@/components/BackLink";
import { ThreadWorld } from "@/components/world/ThreadWorld";

/** Page frame for the creator side and the legal pages: quiet Ivory header with a hairline, quiet footer. "← Back" on
 *  top of every page except the signed-in creator's own dashboard (back=false). `world` puts the home page's thread
 *  world behind the page at that place (creator pages stand in the clearing, where the creators are). */
export function CreatorShell({
  children,
  right,
  back = true,
  world,
  veil = 0.6,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
  back?: boolean;
  world?: number;
  veil?: number;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      {world !== undefined && <ThreadWorld chapter={world} veil={veil} />}
      {/* stays on screen while scrolling, like the brand pages' header (user, 2026-12-11) */}
      <header className="sticky top-0 z-20 border-b border-line bg-bg/75 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
          <Logo href="/" />
          <nav className="flex items-center gap-2 text-[15px]">
            {right ?? (
              <Link href="/" className="rounded-full px-3 py-2 text-muted hover:text-ink">
                For brands
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 md:px-8 md:py-16">
        {back && <BackLink className="mb-6 md:mb-8" />}
        {children}
      </main>
      <footer className="border-t border-line bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-2 px-5 py-6 text-sm text-muted md:px-8">
          <span>Kindred · Made for India’s rising brands and growing creators</span>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/data-deletion" className="hover:text-ink">Delete your data</Link>
        </div>
      </footer>
    </div>
  );
}
