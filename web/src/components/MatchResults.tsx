"use client";
import { Avatar } from "@/components/Avatar";
import { CreatorStats } from "@/components/CreatorStats";
import { ComingSoon, FEW_FITS } from "@/components/ComingSoon";
import type { FitReel, GroupId, Match, ResultsV4 } from "@/lib/review";

const CREATOR: Record<string, string> = {
  female: "Female creator",
  male: "Male creator",
  couple: "Couple",
};

/** The whole card opens the creator's Instagram (user, 2026-12-11: cards back as before the 2026-12-09 table, "click
 *  karne pe Instagram pe redirect ho jaye"). Links and buttons inside the card (reels, contact) keep their own target,
 *  and selecting text does not open it. The @handle stays the real link for keyboards and screen readers. */
export function instagramCard(username: string, locked = false) {
  if (locked) return {};
  return {
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      if ((e.target as HTMLElement).closest("a,button,input,label")) return;
      if (window.getSelection()?.toString()) return;
      window.open(
        `https://www.instagram.com/${encodeURIComponent(username)}/`,
        "_blank",
        "noopener,noreferrer",
      );
    },
    className:
      "cursor-pointer transition-[border-color,box-shadow] hover:border-accent/60",
  };
}

function groupTitle(id: GroupId, r: ResultsV4): { title: string; sub: string } {
  if (id === "specialists")
    return {
      title: "Already showing products like yours",
      sub: `Your kind of product is on camera in two or more of their last 12 reels.`,
    };
  if (id === "category") {
    const cats = [r.product.category, ...r.product.close_categories].join(", ");
    return {
      title: `${cats} creators`,
      sub: "Their regular content is where your product belongs.",
    };
  }
  return {
    title: "Lifestyle and more",
    sub: "Everyday creators with a natural spot for your product in what they already film.",
  };
}

const VERDICT: Record<string, readonly [string, string]> = {
  strong: ["Strong fit", "text-ok"],
  good: ["Good fit", "text-muted"],
};

const KIND: Record<FitReel["kind"], string> = {
  product: "shows a product like yours",
  fit: "your product fits here",
  related: "related items",
};

/** The reels a creator already made that fit the product, with links: the evidence behind the match (2026-12-01). */
export function FitReels({ reels }: { reels?: FitReel[] }) {
  if (!reels?.length) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">Reels they already made</p>
      <ul className="mt-1.5 grid gap-1.5 text-sm">
        {reels.map((r) => (
          <li key={r.reel} className="flex gap-2">
            <span className="text-accent-text" aria-hidden>
              ▸
            </span>
            <span className="min-w-0">
              {r.code ? (
                <a
                  href={`https://www.instagram.com/reel/${encodeURIComponent(r.code)}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-2 hover:underline"
                >
                  {r.topic}
                </a>
              ) : (
                r.topic
              )}{" "}
              <span className="text-xs text-muted">· {KIND[r.kind]}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Brand choices a creator does not meet (creators found by looking a little wider, shown only when they fit). */
export function Unmet({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <p className="mt-3 rounded-[12px] bg-surface-2 px-3 py-2 text-sm text-warn">
      <span className="font-semibold">Outside your choices:</span>{" "}
      {items.join(" · ")}
    </p>
  );
}

export function MatchResults({
  results,
  photos,
  locked = false,
}: {
  results: ResultsV4;
  photos: Record<string, string>;
  locked?: boolean;
}) {
  const groups = results.groups;
  const total = (["specialists", "category", "lifestyle"] as GroupId[]).reduce(
    (a, id) => a + (groups[id]?.length ?? 0),
    0,
  );
  const order: GroupId[] = ["specialists", "category", "lifestyle"];

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-12">
      <p className="text-sm text-muted">
        We checked {results.checked} creators against their last 12 reels for
        your {results.product.product_type}
        {results.product.made_for !== "everyone"
          ? ` (made for ${results.product.made_for})`
          : ""}
        .{" "}
        {results.hidden_weak > 0 &&
          `${results.hidden_weak} had no natural spot for it and are hidden. `}
        Kindred Score mixes how well they can sell it with their engagement and
        reach.
      </p>
      {total < FEW_FITS && (
        <ComingSoon
          count={total}
          product={results.product.product_type}
          category={results.product.category}
        />
      )}
      {order.map((id) =>
        groups[id]?.length ? (
          <section key={id} aria-labelledby={`g-${id}`}>
            <h2 id={`g-${id}`} className="display text-2xl font-bold">
              {groupTitle(id, results).title}{" "}
              <span className="num-apple text-muted">{groups[id].length}</span>
            </h2>
            <p className="mt-1 text-sm text-muted">
              {groupTitle(id, results).sub}
            </p>
            <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
              {groups[id].map((m, i) => (
                <MatchCard
                  key={m.username}
                  m={m}
                  photo={photos[m.username]}
                  i={i}
                  locked={locked}
                />
              ))}
            </ul>
          </section>
        ) : id === "specialists" && total > 0 ? (
          <section key={id}>
            <h2 className="display text-2xl font-bold">
              Already showing products like yours
            </h2>
            <p className="mt-1 text-sm text-muted">
              None of our creators shows this kind of product on camera yet. The
              creators below can still sell it.
            </p>
          </section>
        ) : null,
      )}
    </div>
  );
}

function MatchCard({
  m,
  photo,
  i,
  locked,
}: {
  m: Match;
  photo?: string;
  i: number;
  locked: boolean;
}) {
  const card = instagramCard(m.username, locked);
  return (
    <li
      onClick={card.onClick}
      className={`card rise flex flex-col p-5 md:p-6 ${card.className ?? ""}`}
      style={{ ["--i" as string]: Math.min(i, 8) }}
    >
      <div className="flex items-start gap-4">
        <Avatar src={photo} name={m.username} size={60} locked={locked} />
        <div className="min-w-0 flex-1">
          {locked ? (
            <p className="truncate text-lg font-semibold">
              Creator #{i + 1}{" "}
              <span className="ml-1 select-none text-sm font-normal text-muted blur-[2.5px]">
                @hiddenhandle
              </span>
            </p>
          ) : (
            <a
              href={`https://www.instagram.com/${encodeURIComponent(m.username)}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="block truncate text-lg font-semibold hover:text-accent-text"
            >
              @{m.username}
            </a>
          )}
          <p className="mt-0.5 text-sm text-muted">
            {[CREATOR[m.creator_gender ?? ""], m.category]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        <div className="text-right">
          <p className="num-apple text-3xl font-bold">{m.score}</p>
          <p
            className={`text-xs font-semibold ${(VERDICT[m.verdict] ?? VERDICT.good)[1]}`}
          >
            {(VERDICT[m.verdict] ?? VERDICT.good)[0]}
          </p>
        </div>
      </div>

      <Unmet items={m.unmet} />
      <p className="mt-4 leading-relaxed">{m.why}</p>
      <FitReels reels={m.reels} />
      {!m.reels?.length &&
        (m.product_reels.length > 0 || m.related_reels.length > 0) && (
          <p className="mt-2 text-sm text-muted">
            {m.product_reels.length > 0 &&
              `Your kind of product in ${m.product_reels.length} of their last 12 reels. `}
            {m.related_reels.length > 0 &&
              `Related items in ${m.related_reels.length}.`}
          </p>
        )}

      <CreatorStats c={m} />
    </li>
  );
}
