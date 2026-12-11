import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AccountMenu } from "@/components/AccountMenu";
import { NamePopup } from "@/components/NamePopup";
import { requireBrand } from "@/lib/auth";
import { AppWorld } from "@/components/world/AppWorld";

/** Shell for every signed-in page (Google sign-in required). Checks the login with Supabase Auth before rendering. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const brand = await requireBrand();
  return (
    <div className="min-h-[100dvh]">
      <AppWorld />
      {/* A light, quiet header (Ivory + hairline) over the thread world. */}
      <header className="apphead sticky top-0 z-20 border-b border-line bg-bg/75 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
          <Logo href="/dashboard" />
          <nav className="flex items-center gap-1 text-[15px] text-muted">
            <Link href="/dashboard" className="hidden rounded-full px-3 py-2 hover:text-ink sm:inline-flex">
              Dashboard
            </Link>
            <Link href="/check" className="hidden rounded-full px-3 py-2 hover:text-ink sm:inline-flex">
              Check a creator
            </Link>
            <Link href="/add-creator" className="hidden rounded-full px-3 py-2 hover:text-ink md:inline-flex">
              Add a creator
            </Link>
            <Link href="/find" className="btn btn-primary ml-2 h-10 px-5 text-sm">
              New search
            </Link>
            <span className="ml-2">
              <AccountMenu name={brand.name} email={brand.email} avatar={brand.avatar} />
            </span>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-12">{children}</main>
      {/* Right after Google sign-in: "What is your name?" until the brand answers it (user, 2026-11-27). */}
      {!brand.chatName && <NamePopup />}
    </div>
  );
}
