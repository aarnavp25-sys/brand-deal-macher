import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminGate } from "@/lib/admin/auth";
import { LockButton } from "./AdminLogin";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const NAV = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/searches", "Searches"],
  ["/admin/submissions", "Added creators"],
  ["/admin/creators", "Creators"],
  ["/admin/tables", "All tables"],
] as const;

/**
 * Admin shell. Everyone except the owner's Google account gets the normal 404 page here; every page below checks the
 * lock again itself (layouts are not re-run on every navigation).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const gate = await adminGate();
  if (gate.kind === "hidden") notFound();
  const open = gate.kind === "open";
  return (
    <div className="admin-ui min-h-[100dvh]">
      <header className="sticky top-0 z-20 bg-espresso text-espresso-ink">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/admin" className="display text-xl tracking-wide">
            KINDRED <span className="mono text-sm font-normal opacity-70">/ admin</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="hidden rounded-full px-3 py-1.5 text-sm hover:bg-white/10 sm:inline-flex">
              Back to site
            </Link>
            {open && <LockButton />}
          </div>
        </div>
        {open && (
          <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 text-sm md:px-6" aria-label="Admin sections">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className="shrink-0 rounded-full px-3 py-1.5 hover:bg-white/10">
                {label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">{children}</main>
    </div>
  );
}
