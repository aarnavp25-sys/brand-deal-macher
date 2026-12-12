import type { Metadata } from "next";
import Link from "next/link";
import { currentBrand } from "@/lib/auth";
import { listSearches } from "@/lib/searches";
import { dateShort } from "@/lib/format";
import { DeleteSearch } from "@/components/DeleteSearch";
import { NewSearchButton } from "@/components/NewSearchButton";
import { Cinematic } from "@/components/motion/Cinematic";
import { ThreadWorld } from "@/components/world/ThreadWorld";
import { Highlight } from "@/components/motion/Highlight";

export const metadata: Metadata = { title: "Dashboard" };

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

  // Quieter since 2026-12-12 (user: "premium ... kam text ... bade-bade round boxes hata"): no cards or pills, only the
  // greeting, one action, one number and the list on hairlines. Check / Add a creator live in the header nav.
  return (
    <div className="dash-dark pb-16">
      {/* the home page's world in its dark Umber chapter */}
      <ThreadWorld chapter={2.3} veil={0.5} tone="neel" />

      <section className="flex flex-wrap items-end justify-between gap-10 pt-2">
        <div>
          <Cinematic className="hand text-[64px] leading-[0.95] md:text-[104px]">{first ? `Hi ${first}` : "Welcome"}</Cinematic>
          <Cinematic as="h2" delay={0.5} className="display mt-5 text-[30px] leading-[1.1] md:text-[42px]">
            Tell us what you do, <Highlight delay={1.6}>spill it all</Highlight>
          </Cinematic>
          <NewSearchButton />
        </div>
        {creators > 0 && (
          <p className="grid gap-2 md:text-right">
            <span className="num-apple text-[56px] font-semibold leading-none">{creators}</span>
            <span className="label text-muted">Creators found</span>
          </p>
        )}
      </section>

      <section className="mt-20 max-w-[880px]">
        <h2 className="label border-b border-line pb-3 text-muted">Your searches</h2>
        {searches.length === 0 ? (
          <p className="py-8 text-muted">Your searches will show up here.</p>
        ) : (
          <>
            {done.length > 0 && <SearchList items={done} />}
            {unfinished.length > 0 && (
              <details className="group/more">
                <summary className="flex cursor-pointer list-none items-center justify-between border-b border-line py-5 text-[15px] text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                  <span>Unfinished chats · {unfinished.length}</span>
                  <span aria-hidden className="transition-transform group-open/more:rotate-90">→</span>
                </summary>
                <SearchList items={unfinished} />
              </details>
            )}
          </>
        )}
      </section>
    </div>
  );
}

type SearchRow = Awaited<ReturnType<typeof listSearches>>[number];

/** Saved searches: a finished one opens its creators, an unfinished one opens its chat. */
function SearchList({ items }: { items: SearchRow[] }) {
  return (
    <ul>
      {items.map((s) => {
        const href = s.status === "done" ? `/results/${s.id}` : `/find/${s.id}`;
        return (
          <li key={s.id} className="group flex items-center gap-4 border-b border-line py-5">
            <Link href={href} className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-medium transition-colors group-hover:text-accent-text">{s.title || "Untitled search"}</p>
              <p className="mt-1 truncate text-sm text-muted">
                {[s.categories, s.count != null ? `${s.count} creators` : null, dateShort(s.created_at)].filter(Boolean).join(" · ")}
              </p>
            </Link>
            <span className="transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
              <DeleteSearch id={s.id} />
            </span>
            <Link href={href} aria-label={s.status === "done" ? "View creators" : "Continue the chat"} className="text-lg text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink">
              →
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
