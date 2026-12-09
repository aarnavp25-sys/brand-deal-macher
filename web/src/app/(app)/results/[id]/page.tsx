import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireBrand } from "@/lib/auth";
import { getSearch } from "@/lib/searches";
import { admin } from "@/lib/supabase/admin";
import { Results } from "@/components/Results";
import { type Results as ResultsData, resultCount } from "@/lib/searches";
import { MatchResults } from "@/components/MatchResults";
import { RankedResults } from "@/components/RankedResults";
import { EditAnswers } from "@/components/EditAnswers";
import { BUYERS, CREATOR_GENDERS, type Draft, LANGUAGES, followersLabel } from "@/lib/brief";
import type { Creator } from "@/lib/matching";
import { brandView } from "@/lib/creator/accounts";

function usernamesOf(r: ResultsData): string[] {
  if (r.version === 4) return Object.values(r.groups).flat().map((c) => c.username);
  if (r.version === 5) return r.top.map((c) => c.username);
  return r.creators.map((c) => c.username);
}

/** Creators who signed in with Instagram (2026-12-04): verified badge, their own contact, their Instagram audience if
 *  they allowed it; paused or deleted creators are left out. Applied when the page is shown, so old searches get it. */
async function withCreatorAccounts(r: ResultsData): Promise<ResultsData> {
  const { extras, hidden } = await brandView(usernamesOf(r));
  const fix = <T extends Creator>(c: T): T => {
    const x = extras[c.username];
    if (!x) return c;
    return {
      ...c,
      verified: true,
      ig_audience: x.audience,
      ...(x.barter ? { open_to_barter: true } : {}),
      ...(x.contact ? { contact: { email: x.contact.email, whatsapp: x.contact.whatsapp }, contact_from_creator: true } : {}),
    };
  };
  const keep = (c: Creator) => !hidden.has(c.username);
  if (r.version === 4) {
    const groups = Object.fromEntries(Object.entries(r.groups).map(([k, v]) => [k, v.filter(keep).map(fix)])) as typeof r.groups;
    return { ...r, groups };
  }
  if (r.version === 5) return { ...r, top: r.top.filter(keep).map(fix) };
  return { ...r, creators: r.creators.filter(keep).map(fix) };
}

export const metadata: Metadata = { title: "Creators" };

/** Profile photos live in a private bucket; signed links work for one hour and only reach signed-in brands. */
async function photoLinks(usernames: string[]): Promise<Record<string, string>> {
  if (!usernames.length) return {};
  const { data } = await admin()
    .storage.from("creator-photos")
    .createSignedUrls(usernames.map((u) => `${u}.jpg`), 3600);
  const out: Record<string, string> = {};
  (data ?? []).forEach((d, i) => {
    if (d.signedUrl && !d.error) out[usernames[i]] = d.signedUrl;
  });
  return out;
}

function choices(b: Draft): string[] {
  const out: string[] = [];
  out.push(b.categories?.length ? b.categories.join(", ") : "All categories");
  if (b.customer_gender) out.push(`Buyers: ${BUYERS.find((x) => x.value === b.customer_gender)?.label.toLowerCase()}`);
  if (b.followers_min != null && b.followers_max != null) out.push(followersLabel(b.followers_min, b.followers_max));
  if (b.creator_gender) out.push(CREATOR_GENDERS.find((x) => x.value === b.creator_gender)!.label);
  if (b.languages) out.push(b.languages.length ? b.languages.map((l) => LANGUAGES.find((x) => x.id === l)?.label ?? l).join(", ") : "Any language");
  return out;
}

export default async function ResultsPage({
  params,
}: PageProps<"/results/[id]">) {
  const { id } = await params;
  const brand = await requireBrand(`/results/${id}`);
  const search = await getSearch(brand.id, id);
  if (!search) notFound();
  if (search.status !== "done" || !search.results) redirect(`/find/${id}`);

  const results = await withCreatorAccounts(search.results as ResultsData);
  const names =
    results.version === 4
      ? Object.values(results.groups).flat().map((c) => c.username)
      : results.version === 5
        ? results.top.map((c) => c.username)
        : results.creators.map((c) => c.username);
  const photos = await photoLinks(names);
  const brief = (search.brief ?? {}) as Draft;
  // The last answer that can be changed (searches made before 2026-12-02 have no snapshots, so no button).
  const lastAnswer = search.messages.findLastIndex((m) => m.role === "user" && m.before);

  const n = resultCount(results) ?? 0;
  return (
    <div>
      <Link href="/dashboard" className="text-[15px] text-muted hover:text-ink">
        ← Dashboard
      </Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="display text-[56px] md:text-[96px]">{search.title || "Your creators"}</h1>
          <ul className="mt-5 flex flex-wrap items-center gap-2" aria-label="Your choices">
            {choices(brief).map((c) => (
              <li key={c} className="rounded-full bg-surface px-3.5 py-1.5 text-[13px]">
                {c}
              </li>
            ))}
            <li className="ml-1 text-sm">
              {lastAnswer >= 0 ? (
                <EditAnswers id={search.id} at={lastAnswer} />
              ) : (
                <Link href="/find" className="font-semibold text-accent-text hover:underline">
                  Start a new search
                </Link>
              )}
            </li>
          </ul>
        </div>
        {n > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/results/${search.id}/contact`} className="btn btn-primary h-[52px] px-7 text-base">
              Contact these creators →
            </Link>
          </div>
        )}
      </div>
      {results.version === 5 ? (
        <RankedResults results={results} photos={photos} product={search.title || "product"} />
      ) : results.version === 4 ? (
        <MatchResults results={results} photos={photos} />
      ) : (
        <>
          {results.notice && (
            <p role="status" className="mt-6 rounded-[12px] bg-surface-2 p-4 text-sm leading-relaxed text-muted">
              {results.notice}
            </p>
          )}
          <Results creators={results.creators} photos={photos} />
        </>
      )}
      {n > 0 && (
        <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-espresso p-7 text-espresso-ink md:p-9">
          <div className="min-w-0">
            <p className="title text-2xl">Like these creators?</p>
            <p className="mt-1.5 opacity-80">
              Write your offer once, email them from your own Gmail, or copy a DM for Instagram.
            </p>
          </div>
          <Link href={`/results/${search.id}/contact`} className="btn btn-primary h-[52px] px-7 text-base">
            Contact these creators →
          </Link>
        </div>
      )}
    </div>
  );
}
