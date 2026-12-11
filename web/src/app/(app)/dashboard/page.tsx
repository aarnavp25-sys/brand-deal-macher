import type { Metadata } from "next";
import Link from "next/link";
import { currentBrand } from "@/lib/auth";
import { listSearches } from "@/lib/searches";
import { dateShort } from "@/lib/format";
import { DeleteSearch } from "@/components/DeleteSearch";
import { CheckBox } from "@/components/check/CheckBox";
import { NewSearchButton } from "@/components/NewSearchButton";
import { Cinematic } from "@/components/motion/Cinematic";
import { ThreadWorld } from "@/components/world/ThreadWorld";
import { Highlight } from "@/components/motion/Highlight";
import { WordRoll } from "@/components/motion/WordRoll";

export const metadata: Metadata = { title: "Dashboard" };

const STATUS: Record<string, string> = {
  chatting: "Unfinished",
  ready: "Ready to search",
  searching: "Searching",
  done: "Done",
  failed: "Failed",
};

/**
 * The brand's home after Google sign-in (user, 2026-11-27: "Sign in ke baad ek user dashboard type bana de"):
 * a greeting, one way to start a new search, a few numbers about their searches, and every saved search.
 * A new chat opens only when the brand asks for it here; signing in never drops them into a chat.
 */
export default async function Dashboard() {
  const brand = await currentBrand();
  const searches = brand ? await listSearches(brand.id) : [];
  const first = (brand?.chatName || "").split(/\s+/)[0];
  const done = searches.filter((s) => s.status === "done");
  const creators = done.reduce((a, s) => a + (s.count ?? 0), 0);
  const unfinished = searches.filter((s) => s.status !== "done");
  const open = unfinished.length;

  return (
    <div className="dash-dark pb-10">
      {/* the home page's world in its dark Umber chapter, behind the start of a search */}
      <ThreadWorld chapter={2.3} veil={0.35} tone="neel" />
      {/* greeting in Bodoni italic, Gold (.hand) */}
      <Cinematic className="hand text-[88px] leading-[0.9] md:text-[150px]">{first ? `Hi ${first}` : "Welcome"}</Cinematic>
      <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-muted">
        Find Instagram creators for your <WordRoll words={["clothing brand", "skincare brand", "home bakery", "jewellery brand", "fitness brand"]} />.
      </p>

      {/* One big action: "Start a new search" (2026-12-11; it replaced a chat box that started the chat from here). */}
      <section className="relative mt-10 overflow-hidden rounded-[32px] border border-white/10 bg-[rgb(38_34_26/0.55)] p-7 backdrop-blur-md text-espresso-ink md:p-11">
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="eyebrow text-espresso-ink/70">New search</p>
            <Cinematic as="h2" delay={0.5} className="display mt-4 text-[44px] md:text-[64px]">
              Tell us what you do, <Highlight delay={1.6}>spill it all</Highlight>
            </Cinematic>
            <p className="mt-3 text-lg text-espresso-ink/75">We&rsquo;ll find the creators who already film it.</p>
            <NewSearchButton />
          </div>
          {creators > 0 && (
            <p className="grid gap-1 text-sm opacity-80 md:text-right">
              <span className="num-apple text-[40px] font-bold leading-none opacity-100">{creators}</span>
              creators found so far
            </p>
          )}
        </div>
      </section>

      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="title text-[22px]">Your searches</h2>
            {searches.length > 0 && (
              <p className="text-sm text-muted">
                <span className="num-apple font-semibold text-ink">{searches.length}</span> {searches.length === 1 ? "search" : "searches"}
                {open > 0 && <> · {open} not finished</>}
              </p>
            )}
          </div>
          {searches.length === 0 ? (
            <p className="mt-6 border-y border-line py-8 text-muted">Your first search will show up here, so you can open its creators again any time.</p>
          ) : (
            <>
              {done.length > 0 && <SearchList items={done} start={0} />}
              {unfinished.length > 0 && (
                <>
                  <p className="label mt-8">Unfinished chats</p>
                  <SearchList items={unfinished.slice(0, 4)} start={done.length} />
                  {unfinished.length > 4 && (
                    <details className="group/more">
                      <summary className="mt-3 inline-flex cursor-pointer list-none items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                        <span className="group-open/more:hidden">Show {unfinished.length - 4} more</span>
                        <span className="hidden group-open/more:inline">Show fewer</span>
                      </summary>
                      <SearchList items={unfinished.slice(4)} start={done.length + 4} />
                    </details>
                  )}
                </>
              )}
            </>
          )}
          <p className="mt-4 text-xs text-muted">Saved to your Google account. Nobody else can see them.</p>
        </section>

        <aside className="grid content-start gap-4">
          <div className="rounded-[22px] bg-surface p-6">
            <h3 className="title text-lg">Check any creator</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">Paste a handle: audience health, numbers, past collabs.</p>
            <div className="mt-4">
              <CheckBox compact />
            </div>
          </div>
          <div className="rounded-[22px] bg-surface p-6">
            <h3 className="title text-lg">Know a creator who should be here?</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">We check their reels and list them if they fit.</p>
            <Link href="/add-creator" className="mt-4 inline-flex border-b-[1.5px] border-accent pb-0.5 text-[15px] font-semibold text-accent-text transition-colors hover:text-ink">
              Add a creator →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

type SearchRow = Awaited<ReturnType<typeof listSearches>>[number];

/** Saved searches: a finished one opens its creators, an unfinished one opens its chat. */
function SearchList({ items, start }: { items: SearchRow[]; start: number }) {
  return (
    <ul className="mt-3">
      {items.map((s, i) => {
        const href = s.status === "done" ? `/results/${s.id}` : `/find/${s.id}`;
        const doneRow = s.status === "done";
        return (
          <li key={s.id} className="rise group flex items-center gap-4 border-b border-line px-1 py-5 transition-colors hover:bg-surface md:px-3" style={{ ["--i" as string]: Math.min(start + i + 8, 16) }}>
            <Link href={href} className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold">{s.title || "Untitled search"}</p>
              <p className="mt-1 truncate text-sm text-muted">
                {[s.categories, s.count != null ? `${s.count} creators` : null, dateShort(s.created_at)].filter(Boolean).join(" · ")}
              </p>
            </Link>
            <span className={`mono hidden rounded-lg px-2.5 py-1.5 text-xs sm:inline ${doneRow ? "bg-ok/15 text-ok" : "bg-accent-soft text-accent-text"}`}>
              {STATUS[s.status] ?? s.status}
            </span>
            <Link href={href} className="text-lg text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-label={doneRow ? "View creators" : "Continue the chat"}>
              →
            </Link>
            <DeleteSearch id={s.id} />
          </li>
        );
      })}
    </ul>
  );
}
