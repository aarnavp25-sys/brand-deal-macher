"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { AccountMenu } from "@/components/AccountMenu";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", show: "sm:inline-flex" },
  { href: "/check", label: "Check a creator", show: "sm:inline-flex" },
  { href: "/add-creator", label: "Add a creator", show: "" },
];

/** Header of every signed-in page, laid out like the home page's nav (user, 2026-12-12): wordmark left, links in the
 *  middle, the action right, no bar of its own at the top of the page (a soft blur comes in only once the page
 *  scrolls, so text never runs under it). The page you are on is lit, with a Gold hairline under it. */
export function AppNav({ name, email, avatar }: { name: string; email: string; avatar?: string | null }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`apphead sticky top-0 z-20 transition-[background-color,backdrop-filter] duration-300 ${scrolled ? "is-scrolled backdrop-blur-lg" : ""}`}>
      <div className="mx-auto grid h-[78px] max-w-6xl grid-cols-[1fr_auto] items-center gap-4 px-5 md:grid-cols-[1fr_auto_1fr] md:px-8">
        <Logo href="/dashboard" />
        <nav className="hidden items-center gap-9 text-[14px] font-medium md:flex" aria-label="Main">
          {LINKS.map((l) => {
            const on = pathname === l.href || pathname.startsWith(l.href + "/");
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={`relative py-1.5 transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-accent after:transition-transform after:duration-300 ${
                  on ? "text-ink after:scale-x-100" : "text-muted after:scale-x-0 hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center justify-self-end gap-4">
          {/* small screens: the links sit here, as before */}
          {LINKS.filter((l) => l.show).map((l) => {
            const on = pathname === l.href || pathname.startsWith(l.href + "/");
            return (
              <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={`hidden text-[14px] font-medium ${l.show} md:hidden ${on ? "text-ink" : "text-muted hover:text-ink"}`}>
                {l.label}
              </Link>
            );
          })}
          <Link href="/find" className="inline-flex h-10 items-center rounded-[4px] bg-accent px-5 text-sm font-semibold text-espresso transition-colors hover:bg-[#D6AE84]">
            New search
          </Link>
          <AccountMenu name={name} email={email} avatar={avatar ?? null} />
        </div>
      </div>
    </header>
  );
}
