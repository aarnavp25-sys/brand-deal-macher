import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { CreatorDashboard } from "@/components/creator/CreatorDashboard";
import { Avatar } from "@/components/Avatar";
import { brandInterest, creatorProfile, getAccount, latestAudience, listing } from "@/lib/creator/accounts";
import { sessionAccountId } from "@/lib/creator/secure";
import { CATEGORIES, LANGUAGES } from "@/lib/brief";
import { type Audience, GENDER_LABEL, shares } from "@/lib/creator/types";
import { compact, percent } from "@/lib/format";

export const metadata: Metadata = { title: "Your creator dashboard" };

const STATUS: Record<string, { text: string; tone: string }> = {
  live: { text: "Live on Kindred", tone: "text-ok" },
  adding: { text: "Adding you to Kindred (about 10 minutes)", tone: "text-accent-text" },
  checking: { text: "Being checked by our team", tone: "text-accent-text" },
  paused: { text: "Paused: hidden from brands", tone: "text-muted" },
  // no verdict on the creator here (user, 2026-12-12: do not write that they are "not valid")
  not_listed: { text: "Not in brand searches right now", tone: "text-muted" },
};

/** The signed-in creator's dashboard (creator session cookie, Instagram sign-in only). */
export default async function CreatorPage({ searchParams }: PageProps<"/creator">) {
  const id = await sessionAccountId();
  const acc = id ? await getAccount(id) : null;
  if (!acc) redirect("/creators");
  const sp = await searchParams;

  const [list, interest, aud, prof] = await Promise.all([
    listing(acc.username, acc.followers),
    brandInterest(acc.username),
    latestAudience(acc.id),
    creatorProfile(acc.username),
  ]);
  const langLabel = (id: string) => LANGUAGES.find((l) => l.id === id)?.label ?? id.charAt(0).toUpperCase() + id.slice(1);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const status = acc.paused ? STATUS.paused : STATUS[list.kind];
  const a: Audience = aud?.audience ?? {};
  const age = shares(a.age, 6);
  const gender = shares(a.gender, 3);
  const cities = shares(a.city, 5);

  return (
    <CreatorShell back={false} world={5.9} veil={0.7} right={<span className="px-3 py-2 opacity-80">@{acc.username}</span>}>
      {sp.welcome && (
        <p role="status" className="mb-6 rounded-xl bg-surface p-3.5 text-sm">
          You&rsquo;re signed in with Instagram. Welcome to Kindred!
        </p>
      )}

      <section className="flex flex-wrap items-center gap-5">
        <Avatar src={acc.profile_picture_url} name={acc.username} size={84} />
        <div className="min-w-0">
          <h1 className="display break-all text-[44px] normal-case md:text-[72px]">@{acc.username}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">
            <span className="font-semibold text-ok">✓ Verified with Instagram</span>
            <span className={status.tone}>● {status.text}</span>
          </p>
        </div>
      </section>
      {acc.status === "disconnected" && (
        <p role="alert" className="mt-4 max-w-xl rounded-xl bg-accent-soft p-3.5 text-sm text-accent-text">
          Instagram access was removed. <a href="/api/creator/instagram/start" className="font-semibold underline">Sign in with Instagram again</a> to update your numbers.
        </p>
      )}

      {/* Numbers and brand interest in one Espresso band (redesign 2026-12-09). */}
      <section className="mt-10 grid gap-8 rounded-[32px] bg-espresso p-7 text-espresso-ink md:grid-cols-[1fr_1fr_1.4fr] md:p-10">
        <div>
          <p className="mono text-[11px] uppercase tracking-[0.1em] opacity-70">Followers</p>
          <p className="num-apple mt-2 text-5xl font-bold">{compact(acc.followers)}</p>
        </div>
        <div>
          <p className="mono text-[11px] uppercase tracking-[0.1em] opacity-70">Posts</p>
          <p className="num-apple mt-2 text-5xl font-bold">{compact(acc.media_count)}</p>
        </div>
        <div>
          <p className="mono text-[11px] uppercase tracking-[0.1em] opacity-70">Brand interest · last 30 days</p>
          <p className="mt-2">
            <span className="num-apple text-5xl font-bold">{interest.total}</span>{" "}
            <span className="opacity-80">brand {interest.total === 1 ? "search" : "searches"} showed you</span>
          </p>
          {interest.byCategory.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {interest.byCategory.slice(0, 6).map(([c, n]) => (
                <li key={c} className="rounded-full bg-white/10 px-3 py-1 text-[13px]">
                  {c} <span className="num-apple ml-1 opacity-70">{n}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs opacity-70">Brand names are never shown, only the kind of brand.</p>
        </div>
        <p className="text-xs opacity-60 md:col-span-3">
          {acc.last_sync_at ? `Updated from Instagram ${new Date(acc.last_sync_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "Not updated yet"}
        </p>
      </section>

      {/* What Kindred knows about you, as brands see it, and the brand searches you came up in (user, 2026-12-12) */}
      <div className="mt-5 grid gap-5 md:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <h2 className="label">Your profile on Kindred</h2>
          {prof ? (
            <dl className="mt-4 grid gap-x-6 gap-y-4 text-[15px] sm:grid-cols-2">
              <div><dt className="text-sm text-muted">Category</dt><dd className="mt-0.5 font-semibold">{[prof.category, prof.secondary_category].filter(Boolean).join(" · ") || <span className="font-normal text-muted">Filled in after we read your reels</span>}</dd></div>
              {prof.niche && <div><dt className="text-sm text-muted">Niche</dt><dd className="mt-0.5 font-semibold capitalize">{prof.niche}</dd></div>}
              {prof.what_they_do && <div className="sm:col-span-2"><dt className="text-sm text-muted">What you make</dt><dd className="mt-0.5 leading-relaxed">{prof.what_they_do}</dd></div>}
              {prof.languages.length > 0 && <div><dt className="text-sm text-muted">Languages</dt><dd className="mt-0.5 font-semibold">{prof.languages.map(langLabel).join(", ")}</dd></div>}
              {(prof.audience_gender_est || prof.audience_age_est) && (
                <div><dt className="text-sm text-muted">Audience (estimated)</dt><dd className="mt-0.5 font-semibold capitalize">{[prof.audience_gender_est, prof.audience_age_est].filter(Boolean).join(" · ")}</dd></div>
              )}
              <div><dt className="text-sm text-muted">Typical views</dt><dd className="num-apple mt-0.5 font-semibold">{compact(prof.median_views)}</dd></div>
              <div><dt className="text-sm text-muted">Engagement</dt><dd className="num-apple mt-0.5 font-semibold">{percent(prof.engagement_rate)}</dd></div>
              {prof.reels_per_week != null && <div><dt className="text-sm text-muted">Reels a week</dt><dd className="num-apple mt-0.5 font-semibold">{prof.reels_per_week < 1 ? prof.reels_per_week.toFixed(1) : Math.round(prof.reels_per_week)}</dd></div>}
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted">Past brands</dt>
                {prof.collab_brands.length > 0 ? (
                  <dd className="mt-1.5 flex flex-wrap gap-2">{prof.collab_brands.map((b) => <span key={b} className="chip">{b}</span>)}</dd>
                ) : prof.brand_collabs === "yes" ? (
                  <dd className="mt-0.5"><span className="font-semibold">Yes</span> <span className="text-muted">· your reels show brand work, but the brands aren&rsquo;t named in them.</span></dd>
                ) : prof.read ? (
                  <dd className="mt-0.5"><span className="font-semibold">None yet</span> <span className="text-muted">· no brand tags, paid partnerships or sponsored reels in your last 12 reels.</span></dd>
                ) : (
                  <dd className="mt-0.5"><span className="font-semibold">None yet</span> <span className="text-muted">· Kindred finds brand work by reading your reels. It does this after your next reel.</span></dd>
                )}
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-muted">Kindred hasn&rsquo;t studied your reels yet. Your profile shows up here once it has.</p>
          )}
        </section>
        <section className="card p-6">
          <h2 className="label">Brand searches you appeared in · last 30 days</h2>
          {interest.searches.length > 0 ? (
            <ul className="mt-3">
              {interest.searches.map((x, i) => (
                <li key={i} className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-0">
                  <span className="min-w-0"><span className="block truncate font-semibold capitalize">{x.product}</span><span className="text-sm text-muted">{x.category}</span></span>
                  <span className="num-apple shrink-0 text-sm text-muted">{day(x.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-muted">None yet. When a brand&rsquo;s search shows you, the kind of brand appears here.</p>
          )}
          <p className="mt-3 text-xs text-muted">Only the kind of brand is shown, never its name.</p>
        </section>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <section className="card p-6 md:col-span-2">
          <h2 className="label">Your audience · from Instagram, last 30 days</h2>
          {age.length || gender.length || cities.length ? (
            <div className="mt-4 grid gap-6 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-semibold">Age</h3>
                <ul className="mt-2 space-y-1.5">
                  {age.map(([k, p]) => (
                    <li key={k} className="flex items-center gap-2 text-sm">
                      <span className="num-apple w-12 shrink-0">{k}</span>
                      <span className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(p, 2)}%` }} />
                      <span className="num-apple text-muted">{p}%</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Gender</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {gender.map(([k, p]) => (
                    <li key={k}>
                      {GENDER_LABEL[k] ?? k} <span className="num-apple text-muted">{p}%</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Top cities</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {cities.map(([k, p]) => (
                    <li key={k}>
                      {k} <span className="num-apple text-muted">{p}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">
              Instagram hasn&rsquo;t shared audience numbers yet. They need at least 100 followers and can take a day or two to appear.
            </p>
          )}
        </section>
      </div>

      <CreatorDashboard
        initial={{
          contact_email: acc.contact_email ?? "",
          contact_whatsapp: (acc.contact_whatsapp ?? "").replace(/^\+91/, ""),
          offers_opt_in: acc.offers_opt_in,
          open_to_barter: acc.open_to_barter,
          show_audience: acc.show_audience,
          paused: acc.paused,
          content: acc.prefs.content ?? [],
          languages: acc.prefs.languages ?? [],
        }}
        categories={[...CATEGORIES]}
        languages={LANGUAGES.map((l) => ({ id: l.id, label: l.label }))}
        connected={acc.status === "active"}
      />
    </CreatorShell>
  );
}
