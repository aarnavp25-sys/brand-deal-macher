import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { CreatorDashboard } from "@/components/creator/CreatorDashboard";
import { Avatar } from "@/components/Avatar";
import { brandInterest, getAccount, latestAudience, listing } from "@/lib/creator/accounts";
import { sessionAccountId } from "@/lib/creator/secure";
import { CATEGORIES, LANGUAGES } from "@/lib/brief";
import { type Audience, GENDER_LABEL, shares } from "@/lib/creator/types";
import { compact } from "@/lib/format";

export const metadata: Metadata = { title: "Your creator dashboard" };

const STATUS: Record<string, { text: string; tone: string }> = {
  live: { text: "Live on Kindred", tone: "text-ok" },
  adding: { text: "Adding you to Kindred (about 10 minutes)", tone: "text-accent-text" },
  checking: { text: "Being checked by our team", tone: "text-accent-text" },
  paused: { text: "Paused: hidden from brands", tone: "text-muted" },
  not_listed: { text: "Not listed on Kindred", tone: "text-muted" },
};

/** The signed-in creator's dashboard (creator session cookie, Instagram sign-in only). */
export default async function CreatorPage({ searchParams }: PageProps<"/creator">) {
  const id = await sessionAccountId();
  const acc = id ? await getAccount(id) : null;
  if (!acc) redirect("/creators");
  const sp = await searchParams;

  const [list, interest, aud] = await Promise.all([
    listing(acc.username, acc.followers),
    brandInterest(acc.username),
    latestAudience(acc.id),
  ]);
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
      {list.kind === "not_listed" && !acc.paused && (
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{list.reason}</p>
      )}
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
