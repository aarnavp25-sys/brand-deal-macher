"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import type { BoardRow } from "@/lib/admin/board";
import { Badge, CreatorDetail, type CreatorFull, FMT, day, n, pct, pct2, rate } from "./CreatorDetail";

/*
  The Creators page laid out like Kindred Board (kindred_board/index.html): summary cards that follow the filters,
  the same filters, a sortable table with profile photos, and a drawer with the full creator. All filtering and
  sorting happens in the browser on the rows the server sent (only to the owner with an admin session).
*/

type Col = {
  k: string;
  t: string;
  l?: boolean;
  tip?: string;
  v?: (r: BoardRow) => unknown;
  f?: (x: unknown, r: BoardRow) => ReactNode;
};

const med = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

function eng(x: unknown, r: BoardRow): ReactNode {
  if (x == null)
    return r.reels_count && Number(r.likes_hidden_share) >= 0.999 ? (
      <span className="text-muted" title="The creator hides likes on every reel">
        likes hidden
      </span>
    ) : (
      "—"
    );
  return (
    <>
      {pct(x)}{" "}
      {r.engagement_estimated && (
        <Badge tone="n" title="Few reels with visible likes">
          est.
        </Badge>
      )}
    </>
  );
}

const COLS: Col[] = [
  { k: "username", t: "Creator", l: true },
  { k: "categories", t: "Category", l: true, v: (r) => r.categories.join(", ") || null },
  { k: "followers", t: "Followers", f: n },
  {
    k: "reels_count",
    t: "Reels",
    f: (x, r) =>
      r.fewer_than_12 ? (
        <Badge tone="warn" title="Fewer than 12 reels on the account">
          {String(x)} · &lt;12
        </Badge>
      ) : (
        n(x)
      ),
  },
  { k: "median_views", t: "Median views", f: n },
  { k: "reach_ratio", t: "Reach", f: pct, tip: "median views ÷ followers" },
  { k: "engagement_rate", t: "Engagement", f: eng, tip: "median (likes + comments) ÷ views, visible-like reels" },
  { k: "comment_rate", t: "Comments", f: pct2, tip: "median comments ÷ views" },
  { k: "reels_per_week", t: "Reels / wk", f: rate },
  {
    k: "days_since_last_reel",
    t: "Last reel",
    f: (x, r) =>
      x == null ? (
        "—"
      ) : (
        <>
          {String(x)} d <span className="text-muted">· {day(r.last_reel_at)}</span>
        </>
      ),
  },
  { k: "activity", t: "Activity", l: true, f: (x) => (x === "active" ? <Badge tone="ok">Active</Badge> : <Badge tone="bad">Inactive</Badge>) },
  { k: "content_format", t: "Content format", l: true, f: (x) => FMT[String(x)] ?? "—" },
  {
    k: "ai_cat",
    t: "AI category",
    l: true,
    v: (r) => (r.ai?.category ? r.ai.category + (r.ai.secondary_category ? " + " + r.ai.secondary_category : "") : null),
    f: (x, r) =>
      !r.ai ? (
        <span className="text-muted">not yet</span>
      ) : r.ai.status === "failed" ? (
        <Badge tone="bad">AI failed</Badge>
      ) : (
        String(x ?? "—")
      ),
  },
  { k: "ai_gender", t: "Gender", l: true, v: (r) => r.ai?.creator_gender ?? null, f: (x) => (x ? String(x) : "—") },
  {
    k: "ai_lang",
    t: "Language",
    l: true,
    v: (r) => r.ai?.main_language ?? null,
    f: (x, r) => (x ? String(x).replace("hindi", "Hindi/Hinglish") : r.ai?.status === "done" ? <span className="text-muted">no speech</span> : "—"),
  },
  {
    k: "ai_niche",
    t: "Niche",
    l: true,
    v: (r) => r.ai?.niche_status ?? null,
    f: (x, r) =>
      x === "niche" ? (
        <Badge tone="ok" title={r.ai?.niche ?? ""}>
          niche
        </Badge>
      ) : x === "near_niche" ? (
        <Badge tone="n" title={r.ai?.niche ?? ""}>
          almost
        </Badge>
      ) : x ? (
        <span className="text-muted">mixed</span>
      ) : (
        "—"
      ),
  },
  {
    k: "ai_role",
    t: "Role",
    l: true,
    v: (r) => r.ai?.creator_role ?? null,
    f: (x, r) =>
      x ? (
        <>
          {String(x).replace("expert_educator", "educator")}{" "}
          {r.ai?.show_as_expert && (
            <Badge tone="ok" title="credential verified">
              expert
            </Badge>
          )}
        </>
      ) : (
        "—"
      ),
  },
  {
    k: "ai_collab",
    t: "Brand collabs",
    l: true,
    v: (r) => r.ai?.brand_collabs ?? null,
    f: (x, r) =>
      x === "yes" ? (
        <Badge tone="ok" title={(r.ai?.collab_brands ?? []).join(", ")}>
          yes · {(r.ai?.collab_brands ?? []).length}
        </Badge>
      ) : x ? (
        String(x)
      ) : (
        "—"
      ),
  },
  {
    k: "ai_rev",
    t: "Review",
    l: true,
    v: (r) => (r.ai?.needs_review ? 1 : 0),
    f: (_x, r) =>
      r.ai?.needs_review ? (
        <Badge tone="warn" title={(r.ai.flags ?? []).join("\n")}>
          check
        </Badge>
      ) : (
        ""
      ),
  },
  { k: "collab_share", t: "Collab", f: pct },
  { k: "viral_reels", t: "Viral", f: (x) => String(x ?? 0), tip: "reels ≥ 3 × median views" },
];
const TEXT_SORT = ["username", "categories", "activity", "content_format", "ai_cat", "ai_gender", "ai_lang", "ai_niche", "ai_role", "ai_collab"];

type Filters = {
  q: string;
  cat: string;
  act: string;
  aicat: string;
  gen: string;
  lang: string;
  aist: string;
  rev: boolean;
  fmt: string;
  lt12: boolean;
  est: boolean;
};

export function CreatorBoard({ rows: ALL, hidden }: { rows: BoardRow[]; hidden: number }) {
  const router = useRouter();
  const [f, setF] = useState<Filters>({ q: "", cat: "", act: "active", aicat: "", gen: "", lang: "", aist: "", rev: false, fmt: "", lt12: false, est: false });
  const [sortK, setSortK] = useState("followers");
  const [dir, setDir] = useState(-1);
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<CreatorFull | null>(null);
  const [err, setErr] = useState("");
  const [reloading, setReloading] = useState(false);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((o) => ({ ...o, [k]: v }));

  const opts = useMemo(() => {
    const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort();
    return {
      cats: uniq(ALL.flatMap((r) => r.categories)),
      aicats: uniq(ALL.flatMap((r) => (r.ai ? [r.ai.category, r.ai.secondary_category] : []))),
      langs: uniq(ALL.flatMap((r) => (r.ai?.languages ? Object.keys(r.ai.languages) : []))),
    };
  }, [ALL]);
  const calc = useMemo(() => ALL.map((r) => r.calc_at ?? "").sort().pop(), [ALL]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const out = ALL.filter(
      (r) =>
        (!q || r.username.includes(q) || (r.bio ?? "").toLowerCase().includes(q)) &&
        (!f.aicat || (r.ai && (r.ai.category === f.aicat || r.ai.secondary_category === f.aicat))) &&
        (!f.gen || r.ai?.creator_gender === f.gen) &&
        (!f.lang || (r.ai?.languages && f.lang in r.ai.languages)) &&
        (!f.aist || (f.aist === "none" ? !r.ai : r.ai?.status === f.aist)) &&
        (!f.rev || r.ai?.needs_review) &&
        (!f.cat || r.categories.includes(f.cat)) &&
        (!f.act || r.activity === f.act) &&
        (!f.fmt || r.content_format === f.fmt) &&
        (!f.lt12 || r.fewer_than_12) &&
        (!f.est || r.engagement_estimated),
    );
    const col = COLS.find((c) => c.k === sortK);
    const val = (r: BoardRow) => (col?.v ? col.v(r) : (r as unknown as Record<string, unknown>)[sortK]);
    return out.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === "string" || typeof y === "string") return String(x).localeCompare(String(y)) * dir;
      return (Number(x) - Number(y)) * dir;
    });
  }, [ALL, f, sortK, dir]);

  const cards: [string, ReactNode][] = [
    ["Creators", rows.length],
    ["Active", rows.filter((r) => r.activity === "active").length],
    ["Inactive (45 days)", rows.filter((r) => r.activity === "inactive").length],
    ["Fewer than 12 reels", rows.filter((r) => r.fewer_than_12).length],
    ["Reels analysed", rows.reduce((a, r) => a + (r.reels_count ?? 0), 0).toLocaleString("en-IN")],
    ["Median of median views", n(med(rows.map((r) => r.median_views)))],
    ["Median engagement", pct(med(rows.map((r) => r.engagement_rate)))],
    ["AI analysed", rows.filter((r) => r.ai?.status === "done").length],
    ["AI: needs review", rows.filter((r) => r.ai?.needs_review).length],
  ];

  const openCreator = useCallback(async (u: string) => {
    setOpen(u);
    setDetail(null);
    setErr("");
    const r = await fetch(`/api/admin/creators/${encodeURIComponent(u)}`).catch(() => null);
    if (!r || !r.ok) {
      setErr(r?.status === 404 ? "Not found, or the admin session ended (Lock / 8 hours). Reload the page." : "Could not load this creator.");
      return;
    }
    setDetail((await r.json()) as CreatorFull);
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    setDetail(null);
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [close]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const sel = "field h-9 px-2.5 text-sm";
  return (
    <div>
      <header className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="display text-3xl md:text-4xl">Creators</h1>
        <span className="text-[13px] text-muted">
          {calc ? `Metrics calculated ${new Date(calc).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}
          {hidden ? ` · ${hidden} accounts that are not creators (shops, salons, brands, repost pages) are hidden` : ""}
        </span>
      </header>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        {cards.map(([k, v]) => (
          <div key={k} className="card px-3.5 py-3">
            <div className="text-xs text-muted">{k}</div>
            <div className="num mt-0.5 text-2xl">{v}</div>
          </div>
        ))}
      </section>

      <section className="my-3.5 flex flex-wrap items-center gap-2 text-sm">
        <input type="search" value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="Search username or bio" className={`${sel} w-56`} aria-label="Search username or bio" />
        <select value={f.cat} onChange={(e) => set("cat", e.target.value)} className={sel} aria-label="Category">
          <option value="">All categories</option>
          {opts.cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={f.act} onChange={(e) => set("act", e.target.value)} className={sel} aria-label="Activity">
          <option value="">Active + inactive</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select value={f.aicat} onChange={(e) => set("aicat", e.target.value)} className={sel} aria-label="AI category">
          <option value="">Any AI category</option>
          {opts.aicats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={f.gen} onChange={(e) => set("gen", e.target.value)} className={sel} aria-label="Gender">
          <option value="">Any gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="unclear">Unclear</option>
        </select>
        <select value={f.lang} onChange={(e) => set("lang", e.target.value)} className={sel} aria-label="Language">
          <option value="">Any language</option>
          {opts.langs.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={f.aist} onChange={(e) => set("aist", e.target.value)} className={sel} aria-label="AI status">
          <option value="">Any AI status</option>
          <option value="done">AI done</option>
          <option value="failed">AI failed</option>
          <option value="none">Not analysed yet</option>
        </select>
        <label className="flex items-center gap-1.5 text-muted">
          <input type="checkbox" checked={f.rev} onChange={(e) => set("rev", e.target.checked)} /> Needs review
        </label>
        <select value={f.fmt} onChange={(e) => set("fmt", e.target.value)} className={sel} aria-label="Content format">
          <option value="">Any content format</option>
          {Object.entries(FMT).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-muted">
          <input type="checkbox" checked={f.lt12} onChange={(e) => set("lt12", e.target.checked)} /> Fewer than 12 reels
        </label>
        <label className="flex items-center gap-1.5 text-muted">
          <input type="checkbox" checked={f.est} onChange={(e) => set("est", e.target.checked)} /> Engagement estimated
        </label>
        <span className="ml-auto text-muted">
          <span className="num">{rows.length}</span> of <span className="num">{ALL.length}</span>
        </span>
        <a href="/api/admin/creators-export" className="btn btn-ghost h-9 px-3.5 text-sm">
          Export CSV
        </a>
        <button
          type="button"
          disabled={reloading}
          onClick={() => {
            setReloading(true);
            router.refresh();
            setTimeout(() => setReloading(false), 1500);
          }}
          className="btn btn-ghost h-9 px-3.5 text-sm"
        >
          {reloading ? "Reloading…" : "Reload data"}
        </button>
      </section>

      <div className="card max-h-[calc(100dvh-230px)] overflow-auto p-0">
        <table className="w-full border-collapse text-[13px] [font-variant-numeric:tabular-nums]">
          <thead>
            <tr>
              {COLS.map((c) => (
                <th
                  key={c.k}
                  title={c.tip}
                  onClick={() => {
                    if (c.k === sortK) setDir(-dir);
                    else {
                      setSortK(c.k);
                      setDir(TEXT_SORT.includes(c.k) ? 1 : -1);
                    }
                  }}
                  className={`sticky top-0 z-[1] cursor-pointer select-none whitespace-nowrap border-b border-line bg-surface-2 px-2.5 py-2 text-xs font-semibold text-muted ${c.l ? "text-left" : "text-right"}`}
                >
                  {c.t} <span className="opacity-80">{c.k === sortK ? (dir > 0 ? "▲" : "▼") : ""}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.username} onClick={() => openCreator(r.username)} className="cursor-pointer border-b border-line/70 hover:bg-surface-2/60">
                {COLS.map((c) => {
                  let body: ReactNode;
                  if (c.k === "username") {
                    body = (
                      <span className="flex items-center gap-2">
                        {r.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.photo} alt="" loading="lazy" className="h-7 w-7 flex-none rounded-full bg-line object-cover" />
                        ) : (
                          <span className="h-7 w-7 flex-none rounded-full bg-line" />
                        )}
                        <span className="font-medium">{r.username}</span>
                        {r.is_verified && (
                          <span className="text-xs text-[#3b82c4]" title="Verified">
                            ✔
                          </span>
                        )}
                      </span>
                    );
                  } else {
                    const x = c.v ? c.v(r) : (r as unknown as Record<string, unknown>)[c.k];
                    body = c.f ? c.f(x, r) : x == null ? "—" : String(x);
                  }
                  return (
                    <td key={c.k} className={`whitespace-nowrap px-2.5 py-2 ${c.l ? "text-left" : "num text-right"}`}>
                      {body}
                    </td>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={COLS.length} className="px-4 py-6 text-muted">
                  No creator matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label={`@${open}`}>
          <div className="absolute inset-0 bg-[rgb(20_20_18/0.35)]" onClick={close} />
          <aside className="drawer-in absolute bottom-0 right-0 top-0 w-[min(920px,96vw)] overflow-auto bg-bg shadow-[-12px_0_30px_rgba(0,0,0,.12)]">
            {err ? (
              <div className="p-6">
                <p className="text-accent-text">{err}</p>
                <button type="button" onClick={close} className="btn btn-ghost mt-4 h-9 px-4 text-sm">
                  Close
                </button>
              </div>
            ) : detail ? (
              <CreatorDetail c={detail} onClose={close} />
            ) : (
              <p className="p-6 text-sm text-muted">Loading @{open}…</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
