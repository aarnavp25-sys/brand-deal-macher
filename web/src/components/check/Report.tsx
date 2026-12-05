import { Avatar } from "@/components/Avatar";
import { compact, dateShort, percent } from "@/lib/format";
import { GENDER_LABEL, shares } from "@/lib/creator/types";
import type { Health, Report as R, Signal } from "@/lib/check";

/**
 * The "Check any creator" report (user, 2026-12-06): profile, numbers, how they compare with creators of the same size,
 * Audience health (measured signals, never a "% fake" guess), what they post, past collabs, top reels.
 * Server component; the page re-renders it as each stage of a new check lands. While the AI part is still running,
 * `aiPending` shows placeholders for the AI sections.
 */
export function Report({ r, aiPending }: { r: R; aiPending: boolean }) {
  const days = r.numbers.daysSinceLastReel;
  return (
    <div className="mt-8">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="card min-w-0 p-6 md:p-7">
          <div className="flex items-start gap-4">
            <Avatar src={r.photo} name={r.username} size={76} />
            <div className="min-w-0">
              <h1 className="display text-2xl font-extrabold [overflow-wrap:anywhere] sm:text-3xl md:text-4xl">@{r.username}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {r.kindredVerified && <span className="font-semibold text-ok">✓ Verified with Instagram</span>}
                {r.openToBarter && (
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text">Open to barter</span>
                )}
                {r.instagramVerified && <span className="text-muted">Blue tick on Instagram</span>}
                <a
                  href={`https://www.instagram.com/${r.username}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-accent-text underline-offset-4 hover:underline"
                >
                  Open on Instagram ↗
                </a>
              </p>
            </div>
          </div>
          {r.bio && <p className="mt-4 line-clamp-3 max-w-[70ch] whitespace-pre-line leading-relaxed text-muted">{r.bio}</p>}
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-5">
            <Big label="Followers" value={compact(r.followers)} />
            <Big label="Following" value={compact(r.following)} />
            <Big label="Posts" value={compact(r.posts)} />
          </dl>
          {r.scrapedAt && <p className="mt-4 text-xs text-muted">Data as of {dateShort(r.scrapedAt)}</p>}
        </div>
        <HealthCard h={r.health} />
      </section>

      <h2 className="display mt-10 text-2xl font-bold">Numbers</h2>
      <p className="mt-1 text-sm text-muted">From their last {r.numbers.reelsCount ?? 12} reels.</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Typical views" value={compact(r.numbers.medianViews)} hint="Median views per reel" />
        <Tile label="Reach" value={percent(r.numbers.reachRatio)} hint="Typical views as a share of followers" />
        <Tile label="Engagement" value={percent(r.numbers.engagementRate)} hint="Likes + comments per view" />
        <Tile
          label="Comments"
          value={r.numbers.commentRate != null ? (r.numbers.commentRate * 1000).toFixed(1).replace(/\.0$/, "") : "-"}
          hint="Comments per 1,000 views"
        />
        <Tile label="Reels a week" value={r.numbers.reelsPerWeek != null ? r.numbers.reelsPerWeek.toFixed(1).replace(/\.0$/, "") : "-"} />
        <Tile label="Last reel" value={days == null ? "-" : days < 1 ? "Today" : `${Math.round(days)}d ago`} />
        <Tile label="Best reel" value={compact(r.numbers.maxViews)} hint="Most views on one reel" />
        <Tile label="Likes hidden" value={percent(r.numbers.likesHiddenShare)} hint="Share of reels with likes hidden" />
      </dl>

      {r.compare && r.compare.size >= 30 && (
        <section className="card mt-4 p-6">
          <h3 className="font-semibold">Against creators of the same size</h3>
          <p className="mt-1 text-sm text-muted">
            Compared with {r.compare.size} creators with {r.compare.band} followers on Kindred.
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <Compare label="Reach" pct={r.compare.reachPct} />
            <Compare label="Engagement" pct={r.compare.engagementPct} />
            <Compare label="Comments" pct={r.compare.commentPct} />
          </div>
        </section>
      )}

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="display text-2xl font-bold">What they post</h2>
          {r.content ? (
            <>
              {r.content.summary && <p className="mt-3 leading-relaxed">{r.content.summary}</p>}
              {r.content.whatTheyDo && <p className="mt-2 leading-relaxed text-muted">{r.content.whatTheyDo}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {[r.content.category, r.content.secondary, r.content.niche].filter(Boolean).map((t) => (
                  <span key={t} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-medium">
                    {t}
                  </span>
                ))}
              </div>
              <dl className="mt-5 grid gap-3 text-sm">
                <Row label="Speaks">{r.content.languages.length ? r.content.languages.join(", ") : "No talking, music only"}</Row>
                {r.content.formats.length > 0 && (
                  <Row label="Formats">{r.content.formats.map(([k, n]) => `${human(k)} (${n})`).join(" · ")}</Row>
                )}
                {r.content.topics.length > 0 && <Row label="Topics">{r.content.topics.map(([k, n]) => `${k} (${n})`).join(" · ")}</Row>}
                {(r.content.audienceGender || r.content.audienceAge) && (
                  <Row label="Audience (est.)">
                    {[r.content.audienceGender && AUD[r.content.audienceGender], r.content.audienceAge].filter(Boolean).join(", ")}
                  </Row>
                )}
              </dl>
              <p className="mt-4 text-xs text-muted">From Kindred&rsquo;s video AI, which watched their recent reels.</p>
            </>
          ) : (
            <Pending on={aiPending} text="The AI is watching their reels to see what they post." />
          )}
        </section>

        <section className="card p-6">
          <h2 className="display text-2xl font-bold">Past collabs</h2>
          {r.aiDone ? (
            <>
              {r.collabs.brands.length > 0 ? (
                <>
                  <p className="mt-3 text-sm text-muted">Brands seen in their reels</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.collabs.brands.slice(0, 14).map((b) => (
                      <span key={b} className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium">
                        {b}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-muted">No brand showed up in their recent reels.</p>
              )}
              <dl className="mt-5 grid gap-3 text-sm">
                {r.collabs.collabPosts != null && (
                  <Row label="Collab posts">
                    {r.collabs.collabPosts} of their last {r.numbers.reelsCount ?? 12} reels are joint posts with another account
                  </Row>
                )}
                <Row label="Promotions">
                  {r.collabs.promoReels} of {r.collabs.reelsSeen || r.numbers.reelsCount || 12} reels promote something
                  {r.collabs.promoExamples.length > 0 && <span className="text-muted"> ({r.collabs.promoExamples.join(", ")})</span>}
                </Row>
              </dl>
              <p className="mt-4 text-xs text-muted">Seen in the videos themselves, not taken from captions or hashtags.</p>
            </>
          ) : (
            <>
              {r.collabs.collabPosts != null && (
                <p className="mt-3 text-sm">
                  {r.collabs.collabPosts} of their last {r.numbers.reelsCount ?? 12} reels are joint posts with another account.
                </p>
              )}
              <Pending on={aiPending} text="The AI is checking which brands show up in their reels." />
            </>
          )}
        </section>
      </div>

      {r.audience && <AudienceCard a={r.audience} />}

      {r.topReels.length > 0 && (
        <>
          <h2 className="display mt-10 text-2xl font-bold">Top reels</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {r.topReels.map((t) => (
              <li key={t.url} className="card p-5">
                <a href={t.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-text underline-offset-4 hover:underline">
                  Watch on Instagram ↗
                </a>
                {t.topic && <p className="mt-2 line-clamp-2 text-sm leading-relaxed">{t.topic}</p>}
                <p className="num-apple mt-3 text-sm text-muted">
                  {compact(t.views)} views · {t.likes != null ? `${compact(t.likes)} likes` : "likes hidden"} · {compact(t.comments)} comments
                </p>
                {t.takenAt && <p className="mt-1 text-xs text-muted">{dateShort(t.takenAt)}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const AUD: Record<string, string> = { women: "mostly women", men: "mostly men", unisex: "men and women" };
const human = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const LABEL_STYLE: Record<Health["label"], string> = {
  Healthy: "bg-ok text-white",
  Mixed: "bg-warn text-white",
  "Watch out": "bg-accent text-accent-ink",
  "Not enough data": "bg-white/15 text-espresso-ink",
};
const ICON: Record<Signal["level"], { mark: string; cls: string; sr: string }> = {
  good: { mark: "✓", cls: "bg-ok text-white", sr: "Good" },
  info: { mark: "i", cls: "bg-white/20 text-espresso-ink", sr: "Note" },
  watch: { mark: "!", cls: "bg-accent text-accent-ink", sr: "Watch out" },
};

function HealthCard({ h }: { h: Health }) {
  return (
    <section className="card min-w-0 border-espresso bg-espresso p-6 text-espresso-ink md:p-7" aria-labelledby="health-title">
      <p className="label !text-espresso-ink/70">Audience health</p>
      <div className="mt-3 flex items-center gap-3">
        <h2 id="health-title" className="display text-3xl font-extrabold">
          {h.label}
        </h2>
        {h.signals.some((s) => s.level === "watch") && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${LABEL_STYLE[h.label]}`} aria-hidden>
            {h.signals.filter((s) => s.level === "watch").length} to watch
          </span>
        )}
      </div>
      <ul className="mt-5 grid gap-4">
        {h.signals.map((s) => (
          <li key={s.title} className="flex gap-3">
            <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ICON[s.level].cls}`}>
              <span aria-hidden>{ICON[s.level].mark}</span>
              <span className="sr-only">{ICON[s.level].sr}:</span>
            </span>
            <div>
              <p className="font-semibold leading-snug">{s.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed opacity-80">{s.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-white/15 pt-4 text-xs leading-relaxed opacity-70">
        Signals from public numbers, not a guarantee. Kindred doesn&rsquo;t open follower lists, so it never shows a guessed
        &ldquo;% fake followers&rdquo;.
      </p>
    </section>
  );
}

function AudienceCard({ a }: { a: NonNullable<R["audience"]> }) {
  const gender = shares(a.gender, 3);
  const age = shares(a.age, 3);
  const cities = shares(a.city, 5);
  return (
    <section className="card mt-4 p-6">
      <h2 className="display text-2xl font-bold">Audience, from Instagram</h2>
      <p className="mt-1 text-sm text-muted">Real numbers the creator chose to share with brands on Kindred.</p>
      <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
        {gender.length > 0 && <Row label="Gender">{gender.map(([k, v]) => `${GENDER_LABEL[k] ?? k} ${v}%`).join(" · ")}</Row>}
        {age.length > 0 && <Row label="Age">{age.map(([k, v]) => `${k}: ${v}%`).join(" · ")}</Row>}
        {cities.length > 0 && <Row label="Top cities">{cities.map(([k]) => k).join(", ")}</Row>}
      </dl>
    </section>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="num-apple mt-0.5 text-2xl font-bold">{value}</dd>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5" title={hint}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="num-apple mt-1 text-3xl font-bold">{value}</dd>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Compare({ label, pct }: { label: string; pct: number | null }) {
  if (pct == null) return null;
  const words = pct >= 70 ? "Higher than most" : pct >= 35 ? "About average" : "Lower than most";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{label}</span>
        <span className="text-sm text-muted">{words}</span>
      </div>
      <div className="cmp-bar mt-3" role="img" aria-label={`${label}: higher than ${pct}% of creators of the same size`}>
        <i />
        <span style={{ left: `${Math.min(97, Math.max(3, pct))}%` }} />
      </div>
      <p className="num-apple mt-2 text-sm">Higher than {pct}% of them</p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Pending({ on, text }: { on: boolean; text: string }) {
  return on ? (
    <div className="mt-4 grid gap-2" aria-busy="true">
      <p className="text-muted">
        {text}
        <span className="check-dots" aria-hidden />
      </p>
      <div className="h-3 w-4/5 animate-pulse rounded-full bg-surface-2" />
      <div className="h-3 w-3/5 animate-pulse rounded-full bg-surface-2" />
    </div>
  ) : (
    <p className="mt-3 text-muted">Not available for this creator.</p>
  );
}
