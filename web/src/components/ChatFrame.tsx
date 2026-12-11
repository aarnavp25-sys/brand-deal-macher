"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { AccountMenu } from "@/components/AccountMenu";
import { NewChatLink } from "@/components/NewChatLink";
import { SEARCH_NAME_EVENT } from "@/components/Chat";

type Item = { id: string; title: string | null; status: string; categories: string | null; created_at: string };
type Me = { name: string; email: string; avatar: string | null };

/**
 * The chat page's frame, like ChatGPT (user, 2026-12-11: "ChatGPT ke interface jaisa ... aisa hi kar de"): no app
 * header; a dark sidebar with the wordmark, "New search", the app's links, the brand's searches and the account at
 * the bottom. On phones the sidebar is a drawer opened from a slim top bar.
 */
export function ChatFrame({ items, active, me, children }: { items: Item[]; active: string; me: Me; children: ReactNode }) {
  // the drawer remembers the page it was opened on, so moving to another page closes it (as AccountMenu does)
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  // a search's name, as the chat learns it (Chat.tsx announceName), shown without refreshing the page
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    const onName = (e: Event) => {
      const { id, name } = (e as CustomEvent<{ id: string; name: string }>).detail ?? {};
      if (id && name) setNames((n) => (n[id] === name ? n : { ...n, [id]: name }));
    };
    window.addEventListener(SEARCH_NAME_EVENT, onName);
    return () => window.removeEventListener(SEARCH_NAME_EVENT, onName);
  }, []);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div className="fixed inset-0 z-30 flex bg-bg">
      {open && <button type="button" aria-label="Close the menu" className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside
        aria-label="Kindred menu"
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] shrink-0 flex-col bg-espresso text-espresso-ink transition-transform duration-200 md:static md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 items-center px-5">
          <Logo href="/dashboard" tone="light" />
        </div>
        <div className="grid gap-0.5 px-3">
          <NewChatLink />
          <SideLink href="/dashboard" icon="home">Dashboard</SideLink>
          <SideLink href="/check" icon="check">Check a creator</SideLink>
          <SideLink href="/add-creator" icon="plus">Add a creator</SideLink>
        </div>
        <nav className="mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label="Your searches">
          <Searches items={items.map((s) => (names[s.id] ? { ...s, title: names[s.id] } : s))} active={active} />
        </nav>
        <div className="border-t border-white/10 p-3">
          <AccountMenu {...me} up showName />
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between px-2 md:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open the menu" aria-expanded={open} className="grid size-11 place-items-center rounded-lg text-ink hover:bg-surface-2">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </button>
          <Logo href="/dashboard" />
          <span className="size-11" aria-hidden />
        </div>
        {children}
      </div>
    </div>
  );
}

const ICONS: Record<string, ReactNode> = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z" />,
  check: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  plus: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8.5v7M8.5 12h7" />
    </>
  ),
};

function SideLink({ href, icon, children }: { href: string; icon: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[15px] text-espresso-ink/85 hover:bg-white/8 hover:text-espresso-ink">
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ICONS[icon]}
      </svg>
      {children}
    </Link>
  );
}

/** The brand's searches, newest first: a finished one opens its results, an open one its chat. */
function Searches({ items, active }: { items: Item[]; active: string }) {
  const today = new Date().toDateString();
  const groups: { label: string; rows: Item[] }[] = [];
  for (const s of items) {
    const label = new Date(s.created_at).toDateString() === today ? "Today" : "Earlier";
    const g = groups.find((x) => x.label === label);
    if (g) g.rows.push(s);
    else groups.push({ label, rows: [s] });
  }
  return groups.map((g) => (
    <div key={g.label} className="mt-4 first:mt-1">
      <p className="px-3 pb-1.5 text-xs font-semibold text-espresso-ink/55">{g.label}</p>
      <ul className="grid gap-0.5">
        {g.rows.map((s) => {
          const on = s.id === active;
          const name = s.title || s.categories || (s.status === "chatting" ? "Unfinished search" : "Search");
          return (
            <li key={s.id}>
              <Link
                href={s.status === "done" ? `/results/${s.id}` : `/find/${s.id}`}
                aria-current={on ? "page" : undefined}
                className={`block truncate rounded-lg px-3 py-2 text-[14px] transition-colors ${on ? "bg-white/12 text-espresso-ink" : "text-espresso-ink/75 hover:bg-white/6 hover:text-espresso-ink"}`}
              >
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}
