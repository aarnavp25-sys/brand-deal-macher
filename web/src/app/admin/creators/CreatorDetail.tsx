"use client";
import type { ReactNode } from "react";

/* One creator in full, as in Kindred Board's drawer: profile, 18 metrics, the AI profile, and every scraped post with
   its AI note. Used by the drawer on /admin/creators and by /admin/creators/[username]. Reel covers and videos are on
   the Mac only, so each post links to Instagram instead. */

type Rec = Record<string, unknown>;
export type CreatorFull = {
  profile: Rec;
  metrics: Rec | null;
  ai: Rec | null;
  posts: Rec[];
  notes: Record<string, { reel: string; note: Rec; trimmed_to_s: number | null }>;
  photo: string | null;
};

export const FMT: Record<string, string> = { own_audio: "Own audio", music: "Music / trend", mixed: "Mixed", not_enough_data: "Not enough data" };

export function n(x: unknown): string {
  if (x == null || x === "") return "—";
  const v = Number(x);
  if (!Number.isFinite(v)) return "—";
  return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? (v / 1e3).toFixed(0) + "K" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : String(Math.round(v));
}
export const pct = (x: unknown) => (x == null ? "—" : (Number(x) * 100).toFixed(1) + "%");
export const pct2 = (x: unknown) => (x == null ? "—" : (Number(x) * 100).toFixed(2) + "%");
export const rate = (x: unknown) => (x == null ? "—" : Number(x) < 1 ? Number(x).toFixed(2) : Number(x).toFixed(1));
export const day = (s: unknown) =>
  s ? new Date(String(s)).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "—";

export function Badge({ tone, children, title }: { tone: "ok" | "warn" | "bad" | "n"; children: ReactNode; title?: string }) {
  const cls = {
    ok: "bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] text-ok",
    warn: "bg-[color-mix(in_oklab,var(--warn)_14%,transparent)] text-warn",
    bad: "bg-accent-soft text-accent-text",
    n: "bg-surface-2 text-muted",
  }[tone];
  return (
    <span title={title} className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
      {children}
    </span>
  );
}

function Mix({ o }: { o: unknown }) {
  if (!o || typeof o !== "object") return <>—</>;
  const e = Object.entries(o as Record<string, number>).sort((a, b) => b[1] - a[1]);
  if (!e.length) return <>—</>;
  return (
    <>
      {e.map(([k, v]) => (
        <span key={k} className="mb-1 mr-1 inline-block rounded-full border border-line px-2 py-px text-xs">
          {k} <b className="num">{v}</b>
        </span>
      ))}
    </>
  );
}

function Stat({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="rounded-[12px] border border-line bg-surface px-3 py-2.5">
      <div className="text-[11px] text-muted">{k}</div>
      <div className="num mt-0.5 text-[15px]">{v}</div>
    </div>
  );
}

const yn = (x: unknown) => (x == null ? "—" : x ? "yes" : "no");
const s = (x: unknown) => (x == null || x === "" ? "—" : String(x));

export function CreatorDetail({ c, onClose }: { c: CreatorFull; onClose?: () => void }) {
  const p = c.profile;
  const m = c.metrics ?? {};
  const ai = c.ai;
  const u = String(p.username);
  const posts = c.posts;
  const latest = posts.filter((x) => x.reel_rank).sort((a, b) => Number(a.reel_rank) - Number(b.reel_rank));
  const pinned = posts.filter((x) => x.is_pinned);
  const grid = posts
    .filter((x) => x.in_grid && !x.reel_rank && !x.is_pinned)
    .sort((a, b) => String(b.taken_at ?? "").localeCompare(String(a.taken_at ?? "")));
  const links = (Array.isArray(p.bio_links) ? p.bio_links : []) as { url: string; title?: string }[];
  const engagement =
    m.engagement_rate == null ? (
      Number(m.likes_hidden_share) >= 0.999 ? (
        <span className="text-muted">likes hidden</span>
      ) : (
        "—"
      )
    ) : (
      <>
        {pct(m.engagement_rate)} <span className="text-xs font-normal text-muted">· {s(m.engagement_reels)} reels</span>
      </>
    );

  return (
    <div>
      <div className="flex items-start gap-4 px-6 pb-2 pt-6">
        {c.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.photo} alt="" className="h-[72px] w-[72px] flex-none rounded-full object-cover" />
        ) : (
          <div className="h-[72px] w-[72px] flex-none rounded-full bg-surface-2" />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">
            @{u} {p.is_verified === true && <span className="text-xs text-[#3b82c4]">✔ verified</span>}
          </h2>
          <div className="mt-1 text-sm text-muted">
            <span className="num">{n(p.followers)}</span> followers · <span className="num">{n(p.following)}</span> following ·{" "}
            <span className="num">{s(p.total_posts_text ?? p.total_posts)}</span> posts ·{" "}
            {m.activity === "active" ? <Badge tone="ok">Active</Badge> : <Badge tone="bad">Inactive</Badge>}{" "}
            {m.fewer_than_12 === true && <Badge tone="warn">{s(m.reels_count)} reels · fewer than 12</Badge>}
          </div>
          {typeof p.bio === "string" && p.bio && <p className="mt-2 whitespace-pre-wrap text-sm">{p.bio}</p>}
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[13px]">
            {links.map((l, i) => (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="text-accent-text underline-offset-2 hover:underline">
                {l.title || l.url}
              </a>
            ))}
            <a href={`https://www.instagram.com/${u}/`} target="_blank" rel="noopener noreferrer" className="text-accent-text underline-offset-2 hover:underline">
              Instagram profile ↗
            </a>
          </div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-ghost h-9 flex-none px-4 text-sm">
            Close
          </button>
        )}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2 px-6 py-2">
        <Stat k="Median views" v={n(m.median_views)} />
        <Stat k="Mean views" v={n(m.mean_views)} />
        <Stat k="Max views" v={n(m.max_views)} />
        <Stat k="Reach (median ÷ followers)" v={pct(m.reach_ratio)} />
        <Stat k={`Engagement${m.engagement_estimated ? " (est.)" : ""}`} v={engagement} />
        <Stat k="Comment rate" v={pct2(m.comment_rate)} />
        <Stat k="Likes hidden" v={pct(m.likes_hidden_share)} />
        <Stat k="Reels / week" v={rate(m.reels_per_week)} />
        <Stat k="Median gap" v={m.median_gap_days == null ? "—" : Number(m.median_gap_days).toFixed(1) + " d"} />
        <Stat k="Longest gap" v={m.max_gap_days == null ? "—" : Number(m.max_gap_days).toFixed(0) + " d"} />
        <Stat k="Last reel" v={m.days_since_last_reel == null ? "—" : `${m.days_since_last_reel} days ago`} />
        <Stat k="Viral reels (≥3× median)" v={s(m.viral_reels ?? 0)} />
        <Stat k="Collab reels" v={pct(m.collab_share)} />
        <Stat k="Tags others" v={pct(m.tagged_share)} />
        <Stat k="Content format" v={FMT[String(m.content_format)] ?? "—"} />
        <Stat
          k="Own audio share"
          v={
            <>
              {pct(m.original_audio_share)} <span className="text-xs font-normal text-muted">· {s(m.audio_known_reels ?? 0)} known</span>
            </>
          }
        />
        <Stat k="Median length" v={m.median_duration_s == null ? "—" : Math.round(Number(m.median_duration_s)) + " s"} />
        <Stat k="Reels counted" v={s(m.reels_count)} />
      </div>

      <div className="card mx-6 my-2 p-4">
        {!ai ? (
          <>
            <h4 className="text-[13px] font-semibold text-accent-text">AI profile</h4>
            <p className="text-sm text-muted">Not analysed yet.</p>
          </>
        ) : (
          <>
            <h4 className="mb-2 text-[13px] font-semibold text-accent-text">
              AI profile · {s(ai.status)}
              {ai.stop_reason ? ` · ${s(ai.stop_reason)}` : ""} · <span className="num">{s(ai.reels_noted ?? 0)}</span>/
              <span className="num">{s(ai.reels_total ?? 0)}</span> reels · {s(ai.prompt_version)}
            </h4>
            <dl className="grid grid-cols-[170px_1fr] gap-x-3 gap-y-1 text-[13px] leading-relaxed">
              <dt className="text-muted">Summary</dt>
              <dd>{s(ai.summary)}</dd>
              <dt className="text-muted">What they do</dt>
              <dd>{s(ai.what_they_do)}</dd>
              <dt className="text-muted">Category</dt>
              <dd>
                <b>{s(ai.category)}</b>
                {ai.secondary_category ? (
                  <>
                    {" "}
                    + <b>{s(ai.secondary_category)}</b>
                  </>
                ) : null}
              </dd>
              <dt className="text-muted">Content mix (reels)</dt>
              <dd>
                <Mix o={ai.content_mix} />
              </dd>
              <dt className="text-muted">Format mix</dt>
              <dd>
                <Mix o={ai.format_mix} />
              </dd>
              <dt className="text-muted">Account type</dt>
              <dd>
                {s(ai.account_type)} · own products {yn(ai.sells_own_products)} · services {yn(ai.offers_services)}
              </dd>
              <dt className="text-muted">Creator gender</dt>
              <dd>{s(ai.creator_gender)}</dd>
              <dt className="text-muted">Languages spoken (reels)</dt>
              <dd>
                <Mix o={ai.languages} />
              </dd>
              <dt className="text-muted">Niche</dt>
              <dd>
                {s(ai.niche_status)} · {ai.niche ? String(ai.niche) : ""}
              </dd>
              <dt className="text-muted">Role</dt>
              <dd>
                {s(ai.creator_role)}
                {ai.secondary_role ? ` + ${s(ai.secondary_role)}` : ""} · expert shown: {ai.show_as_expert ? `yes (${s(ai.credentials)})` : "no"}
              </dd>
              <dt className="text-muted">Audience (estimated)</dt>
              <dd>
                {s(ai.audience_gender_est)}, {s(ai.audience_age_est)} · bio says: {s(ai.audience_stated)}
              </dd>
              <dt className="text-muted">In India</dt>
              <dd>{s(ai.in_india)}</dd>
              <dt className="text-muted">Content made for</dt>
              <dd>
                <Mix o={ai.content_made_for} />
              </dd>
              <dt className="text-muted">Products for</dt>
              <dd>
                <Mix o={ai.products_for} />
              </dd>
              <dt className="text-muted">Brand collabs</dt>
              <dd>
                {s(ai.brand_collabs)}{" "}
                {((ai.collab_brands as string[]) ?? []).map((b) => (
                  <span key={b} className="mb-1 mr-1 inline-block rounded-full border border-line px-2 py-px text-xs">
                    {b}
                  </span>
                ))}
              </dd>
              <dt className="text-muted">Journeys</dt>
              <dd>
                {((ai.journeys as { what: string; evidence?: string[] }[]) ?? []).length
                  ? ((ai.journeys as { what: string; evidence?: string[] }[]) ?? []).map((j, i) => (
                      <div key={i}>
                        {j.what} <span className="text-muted">({(j.evidence ?? []).join(", ")})</span>
                      </div>
                    ))
                  : "—"}
              </dd>
              <dt className="text-muted">Quality</dt>
              <dd>{s(ai.quality)}</dd>
              <dt className="text-muted">Flags</dt>
              <dd>
                {((ai.flags as string[]) ?? []).length
                  ? ((ai.flags as string[]) ?? []).map((f, i) => (
                      <div key={i}>
                        {ai.needs_review ? "⚠️ " : ""}
                        {f}
                      </div>
                    ))
                  : "—"}
              </dd>
              <dt className="text-muted">Cost</dt>
              <dd className="num">${Number(ai.cost ?? 0).toFixed(4)}</dd>
            </dl>
          </>
        )}
      </div>

      <p className="px-6 pb-1.5 text-xs text-muted">
        Scraped {day(p.scraped_at)} · metrics {m.calc_at ? new Date(String(m.calc_at)).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"} ·
        numbers are a snapshot. Reel covers and videos are on the Mac only (Kindred Board); open a reel on Instagram to watch it.
      </p>

      <Posts title={`Latest ${latest.length} reels (newest first, pinned excluded)`} list={latest} c={c} u={u} />
      {pinned.length > 0 && <Posts title={`Pinned reels (${pinned.length})`} list={pinned} c={c} u={u} />}
      {grid.length > 0 && <Posts title={`Other profile-grid posts (${grid.length})`} list={grid} c={c} u={u} />}
    </div>
  );
}

function Posts({ title, list, c, u }: { title: string; list: Rec[]; c: CreatorFull; u: string }) {
  return (
    <>
      <h3 className="mx-6 mb-2 mt-5 text-sm font-semibold">{title}</h3>
      {list.length === 0 ? (
        <p className="px-6 text-xs text-muted">No reels.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5 px-6 pb-5">
          {list.map((x) => (
            <Post key={String(x.shortcode)} x={x} c={c} u={u} />
          ))}
        </div>
      )}
    </>
  );
}

function Post({ x, c, u }: { x: Rec; c: CreatorFull; u: string }) {
  const t = c.notes[String(x.shortcode)];
  const nn = (t?.note ?? {}) as Rec;
  const people = (nn.people as { role: string; gender: string }[]) ?? [];
  const own = people.find((z) => z.role === "account_owner");
  const products = (nn.products as { level: string; brand?: string; item: string }[]) ?? [];
  const langs = (nn.spoken_languages as string[]) ?? [];
  const co = ((x.coauthors as { username: string }[]) ?? []).filter((z) => z.username !== u);
  const kind = String(x.kind ?? "");
  return (
    <div className="overflow-hidden rounded-[12px] border border-line bg-surface text-xs leading-[1.45]">
      <div className="flex items-center justify-between border-b border-line bg-surface-2 px-2.5 py-1.5">
        <span className="font-semibold">{x.reel_rank ? `#${x.reel_rank}` : x.is_pinned ? "pinned" : kind}</span>
        <a
          href={`https://www.instagram.com/${kind === "reel" ? "reel" : "p"}/${String(x.shortcode)}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text hover:underline"
        >
          open ▶
        </a>
      </div>
      <div className="space-y-0.5 px-2.5 py-2">
        <div>
          <b>{day(x.taken_at)}</b> · {kind}
          {x.duration_s ? ` · ${Math.round(Number(x.duration_s))}s` : ""}
        </div>
        {x.views != null && (
          <div>
            <span className="num">{n(x.views)}</span> views · {x.likes_hidden ? "likes hidden" : <><span className="num">{n(x.likes)}</span> likes</>} ·{" "}
            <span className="num">{n(x.comments)}</span> comments
          </div>
        )}
        {x.music_title ? (
          <div className="text-muted">
            ♪ {x.is_original_audio ? "Original audio" : `${String(x.music_title)} — ${s(x.music_artist)}`}
          </div>
        ) : null}
        {co.length > 0 && <div>Collab: {co.map((z) => "@" + z.username).join(", ")}</div>}
        {x.location_name ? <div className="text-muted">📍 {String(x.location_name)}</div> : null}
        {x.caption ? (
          <div className="line-clamp-2 text-muted" title={String(x.caption)}>
            {String(x.caption)}
          </div>
        ) : null}
        {t && (
          <div className="mt-1.5 space-y-px border-t border-dashed border-line pt-1.5">
            <div>
              <b>AI {t.reel}:</b> {s(nn.category)}
              {nn.secondary_category ? ` + ${String(nn.secondary_category)}` : ""} · {s(nn.format)}
            </div>
            {nn.topic ? <div>{String(nn.topic)}</div> : null}
            {nn.what_happens ? <div className="text-muted">{String(nn.what_happens)}</div> : null}
            <div className="text-muted">
              🗣 {s(nn.speech)} {langs.length ? `· ${langs.join(", ")}` : ""}
            </div>
            <div className="text-muted">
              for {s(nn.made_for)} · owner {own ? own.gender : "not on screen"}
              {t.trimmed_to_s ? ` · first ${t.trimmed_to_s}s analysed` : ""}
            </div>
            {products.length > 0 && <div>🛍 {products.map((z) => `${z.level}: ${z.brand ? z.brand + " " : ""}${z.item}`).join("; ")}</div>}
            {nn.milestone ? <div>⭐ {String(nn.milestone)}</div> : null}
          </div>
        )}
      </div>
    </div>
  );
}
