"use client";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { compact, percent } from "@/lib/format";
import type { Creator } from "@/lib/matching";
import type { FitReel } from "@/lib/review";
import { GENDER_LABEL, shares } from "@/lib/creator/types";
import { Highlight } from "@/components/motion/Highlight";
import { openUnlockModal } from "@/components/UnlockModal";

/*
  Results as one ranked table (redesign 2026-12-09; sir: "UI bahut clustered lag raha hai"). Each row: rank, photo,
  handle, one line of why, followers, avg views, engagement, Kindred Score. Everything else (the reels they already
  made, brand collabs, reach, comments, languages, audience, contact) opens under the row on a click; the first row
  starts open. Used for AI results (lib/review) and code-only results (lib/rank).
*/

export type Row = {
  c: Creator;
  score: number;
  why: string;
  /** "Already films products like yours" etc.: one short tag next to the handle */
  tag?: string | null;
  reels?: FitReel[];
  unmet?: string[];
  /** extra facts for code-only results (niche, a portfolio/studio label) */
  note?: string | null;
};

type Sort = "fit" | "followers" | "views" | "engagement";
const SORTS: [Sort, string][] = [
  ["fit", "Best fit"],
  ["followers", "Followers"],
  ["views", "Avg views"],
  ["engagement", "Engagement"],
];

const KIND: Record<FitReel["kind"], string> = { product: "shows a product like yours", fit: "your product fits here", related: "related items" };
const AUDIENCE: Record<string, string> = { women: "mostly women", men: "mostly men", unisex: "men and women" };
const CREATOR: Record<string, string> = { female: "Female", male: "Male", couple: "Couple" };

export function CreatorTable({ rows, photos, locked = false }: { rows: Row[]; photos: Record<string, string>; locked?: boolean }) {
  const [sort, setSort] = useState<Sort>("fit");
  const [open, setOpen] = useState<string | null>(rows[0]?.c.username ?? null);
  const sorted = useMemo(() => {
    const v = (r: Row) =>
      sort === "fit" ? r.score : sort === "followers" ? r.c.followers : sort === "views" ? (r.c.mean_views ?? r.c.median_views ?? 0) : (r.c.engagement_rate ?? 0);
    return [...rows].sort((a, b) => v(b) - v(a) || b.score - a.score);
  }, [rows, sort]);

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[15px] text-muted">
          <span className="num-apple font-semibold text-ink">{rows.length}</span> {rows.length === 1 ? "creator" : "creators"}{" "}
          <Highlight>{rows.length === 1 ? "fits" : "fit"}</Highlight> your brand
        </p>
        <div className="inline-flex rounded-full bg-surface p-1" role="group" aria-label="Sort creators">
          {SORTS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={sort === k}
              onClick={() => setSort(k)}
              className={`rounded-full px-4 py-2 text-sm transition-colors ${sort === k ? "bg-espresso font-semibold text-espresso-ink" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 hidden grid-cols-[36px_56px_minmax(0,1fr)_96px_96px_104px_64px_24px] gap-4 border-b border-line px-4 pb-3 md:grid">
        {["#", "", "Creator", "Followers", "Avg views", "Engagement", "Score", ""].map((h, i) => (
          <span key={i} className="mono text-[11px] uppercase tracking-[0.1em] text-muted">
            {h}
          </span>
        ))}
      </div>

      <ol>
        {sorted.map((r, i) => {
          const isOpen = open === r.c.username;
          return (
            <li key={r.c.username} className="rise" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : r.c.username)}
                aria-expanded={isOpen}
                className={`grid w-full grid-cols-[28px_48px_minmax(0,1fr)_56px] items-center gap-3 rounded-[18px] px-3 py-4 text-left transition-colors md:grid-cols-[36px_56px_minmax(0,1fr)_96px_96px_104px_64px_24px] md:gap-4 md:px-4 ${
                  isOpen ? "bg-surface" : "border-b border-line hover:bg-surface"
                }`}
              >
                <span className="num-apple text-[15px] font-semibold text-muted">{i + 1}</span>
                <Avatar src={photos[r.c.username]} name={r.c.username} size={52} locked={locked} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {locked ? (
                      <>
                        <span className="truncate text-[17px] font-semibold">Creator #{i + 1}</span>
                        <span className="select-none rounded-md bg-line/70 px-2 py-0.5 text-[12px] text-muted blur-[2.5px]" aria-hidden>
                          @hiddenhandle
                        </span>
                      </>
                    ) : (
                      <span className="truncate text-[17px] font-semibold">@{r.c.username}</span>
                    )}
                    {r.c.verified && (
                      <span className="grid size-4 place-items-center rounded-full bg-espresso text-[10px] text-espresso-ink" title="Verified with Instagram" aria-label="Verified">
                        ✓
                      </span>
                    )}
                    {r.c.open_to_barter && <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">Open to barter</span>}
                    {r.tag && <span className="hidden rounded-md bg-line/60 px-2 py-0.5 text-[11px] font-semibold text-ink sm:inline">{r.tag}</span>}
                  </span>
                  <span className="mt-1 block truncate text-sm text-muted">{r.why || [CREATOR[r.c.creator_gender ?? ""], r.c.category].filter(Boolean).join(" · ")}</span>
                </span>
                <Num v={compact(r.c.followers)} className="hidden md:block" />
                <Num v={compact(r.c.mean_views ?? r.c.median_views)} className="hidden md:block" />
                <Num v={percent(r.c.engagement_rate)} note={r.c.engagement_estimated ? "est." : undefined} className="hidden md:block" />
                <Score n={r.score} />
                <span className="hidden text-muted md:block" aria-hidden>
                  {isOpen ? "⌃" : "⌄"}
                </span>
              </button>
              {isOpen && <Detail r={r} locked={locked} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Num({ v, note, className = "" }: { v: string; note?: string; className?: string }) {
  return (
    <span className={`num-apple text-[18px] font-semibold ${className}`}>
      {v}
      {note && <span className="ml-1 text-xs font-normal text-muted">{note}</span>}
    </span>
  );
}

/** Kindred Score in an Espresso circle with a Persimmon dot. */
export function Score({ n, size = 48 }: { n: number; size?: number }) {
  return (
    <span
      className="num-apple relative grid place-items-center rounded-full bg-espresso font-bold text-espresso-ink"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      title="Kindred Score"
    >
      {n}
      <span className="absolute right-0.5 top-0.5 size-2.5 rounded-full border-2 border-bg bg-accent" aria-hidden />
    </span>
  );
}

function Detail({ r, locked }: { r: Row; locked: boolean }) {
  const c = r.c;
  const brands = c.collab_brands ?? [];
  const contact = c.contact ?? {};
  const ig = c.ig_audience;
  const gender = shares(ig?.gender, 2);
  const age = shares(ig?.age, 2);
  return (
    <div className="mb-3 mt-1 grid gap-8 rounded-[22px] bg-surface p-6 md:grid-cols-[1.2fr_1fr_1fr] md:p-7">
      <div>
        <H>Why they fit</H>
        <p className="text-[17px] leading-relaxed">{r.why || "—"}</p>
        {r.note && <p className="mt-3 text-sm text-muted">{r.note}</p>}
        {r.unmet?.length ? (
          <p className="mt-4 rounded-xl bg-bg px-3 py-2 text-sm text-warn">
            <span className="font-semibold">Outside your choices:</span> {r.unmet.join(" · ")}
          </p>
        ) : null}
        <H className="mt-6">Brand collabs</H>
        {brands.length ? (
          <div className="flex flex-wrap gap-1.5">
            {brands.slice(0, 6).map((b) => (
              <span key={b} className="rounded-lg bg-bg px-2.5 py-1 text-[13px]">
                {b}
              </span>
            ))}
            {brands.length > 6 && <span className="rounded-lg bg-bg px-2.5 py-1 text-[13px] text-muted">+{brands.length - 6}</span>}
          </div>
        ) : (
          <p className="text-sm text-muted">{c.brand_collabs === "yes" ? "Yes, brands not named" : "None seen yet"}</p>
        )}
      </div>

      <div>
        <H>Reels they already made</H>
        {r.reels?.length ? (
          <ul className="grid gap-3">
            {r.reels.map((x) => (
              <li key={x.reel} className="flex items-center gap-3 text-[15px]">
                <span className="h-12 w-9 shrink-0 rounded-lg bg-[linear-gradient(160deg,#C9B79C,#8E735A)]" aria-hidden />
                <span className="min-w-0">
                  {x.code ? (
                    <a href={`https://www.instagram.com/reel/${encodeURIComponent(x.code)}/`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {x.topic}
                    </a>
                  ) : (
                    x.topic
                  )}
                  <span className="mt-0.5 block text-xs text-muted">{KIND[x.kind]}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No single reel to point to; their regular content fits.</p>
        )}
      </div>

      <div>
        <H>Details</H>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[15px]">
          <dt className="text-muted">Creator</dt>
          <dd>{[CREATOR[c.creator_gender ?? ""], c.category].filter(Boolean).join(" · ") || "—"}</dd>
          <dt className="text-muted">Reach</dt>
          <dd className="num-apple">{percent(c.reach_ratio)}</dd>
          <dt className="text-muted">Avg comments</dt>
          <dd className="num-apple">{compact(c.avg_comments)}</dd>
          <dt className="text-muted">Speaks</dt>
          <dd>{c.languages.length ? c.languages.join(", ") : "no talking, music only"}</dd>
          <dt className="text-muted">Audience</dt>
          <dd>
            {ig && (gender.length || age.length)
              ? [gender.map(([k, v]) => `${GENDER_LABEL[k] ?? k} ${v}%`).join(" · "), age.map(([k, v]) => `${k}: ${v}%`).join(" · ")].filter(Boolean).join(" · ") + " (Instagram)"
              : c.audience_gender
                ? `${AUDIENCE[c.audience_gender] ?? c.audience_gender} (est.)`
                : "—"}
          </dd>
          {(contact.email || contact.phone || contact.whatsapp) && (
            <>
              <dt className="text-muted">{c.contact_from_creator ? "Contact (from the creator)" : "Contact (from their bio)"}</dt>
              <dd className="flex flex-col gap-1">
                {contact.email && (
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-accent-text">
                    {contact.email}
                  </a>
                )}
                {contact.phone && (
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="tabular-nums hover:text-accent-text">
                    {contact.phone}
                  </a>
                )}
                {contact.whatsapp && (
                  <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-accent-text">
                    WhatsApp
                  </a>
                )}
              </dd>
            </>
          )}
        </dl>
        {locked ? (
          <div className="mt-5 rounded-2xl border border-line bg-bg p-4">
            <p className="text-sm font-semibold">Instagram @handle, reel links &amp; contact locked</p>
            <p className="mt-1 text-xs text-muted">Unlock this search to reveal handles, email/WhatsApp, and outreach.</p>
            <button type="button" onClick={openUnlockModal} className="btn btn-primary mt-3 h-9 px-4 text-xs">
              Unlock creators — ₹99
            </button>
          </div>
        ) : (
          <a
            href={`https://www.instagram.com/${encodeURIComponent(c.username)}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex border-b-[1.5px] border-espresso pb-0.5 text-sm font-semibold text-espresso"
          >
            Open their Instagram →
          </a>
        )}
      </div>
    </div>
  );
}

function H({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h4 className={`mono mb-3 text-[11px] uppercase tracking-[0.1em] text-muted ${className}`}>{children}</h4>;
}
