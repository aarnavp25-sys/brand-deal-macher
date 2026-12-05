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
    <CreatorShell right={<span className="px-3 py-2 opacity-80">@{acc.username}</span>}>
      {sp.welcome && (
        <p role="status" className="mb-6 rounded-[12px] border border-line bg-surface p-3 text-sm">
          You&rsquo;re signed in with Instagram. Welcome to Kindred!
        </p>
      )}

      <section className="flex flex-wrap items-center gap-4">
        <Avatar src={acc.profile_picture_url} name={acc.username} size={72} />
        <div>
          <h1 className="display text-3xl font-extrabold md:text-4xl">@{acc.username}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-semibold text-ok">✓ Verified with Instagram</span>
            <span className={status.tone}>● {status.text}</span>
          </p>
        </div>
      </section>
      {list.kind === "not_listed" && !acc.paused && (
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{list.reason}</p>
      )}
      {acc.status === "disconnected" && (
        <p role="alert" className="mt-4 max-w-xl rounded-[12px] border border-line bg-surface p-3 text-sm text-accent-text">
          Instagram access was removed. <a href="/api/creator/instagram/start" className="font-semibold underline">Sign in with Instagram again</a> to update your numbers.
        </p>
      )}

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="label">Your numbers</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-muted">Followers</dt>
              <dd className="num-apple mt-1 text-2xl font-semibold">{compact(acc.followers)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Posts</dt>
              <dd className="num-apple mt-1 text-2xl font-semibold">{compact(acc.media_count)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted">
            {acc.last_sync_at ? `Updated from Instagram ${new Date(acc.last_sync_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "Not updated yet"}
          </p>
        </section>

        <section className="card p-6">
          <h2 className="label">Brand interest · last 30 days</h2>
          <p className="mt-4">
            <span className="num-apple text-4xl font-semibold">{interest.total}</span>{" "}
            <span className="text-muted">brand {interest.total === 1 ? "search" : "searches"} showed you</span>
          </p>
          {interest.byCategory.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {interest.byCategory.slice(0, 6).map(([c, n]) => (
                <li key={c} className="chip">
                  {c} <span className="num-apple ml-1 opacity-60">{n}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">Brand names are never shown, only the kind of brand.</p>
        </section>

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
