"use client";
import { Avatar } from "@/components/Avatar";
import { CreatorStats } from "@/components/CreatorStats";
import type { ResultsV5 } from "@/lib/rank";
import { FitReels, Unmet, instagramCard } from "@/components/MatchResults";
import { ComingSoon, FEW_FITS } from "@/components/ComingSoon";

const CREATOR: Record<string, string> = {
  female: "Female creator",
  male: "Male creator",
  couple: "Couple",
};

/** Top 20 by the candidate score (lib/rank.ts); at least 10, with what added creators miss (2026-12-01). */
export function RankedResults({
  results,
  photos,
  product,
  locked = false,
}: {
  results: ResultsV5;
  photos: Record<string, string>;
  product: string;
  locked?: boolean;
}) {
  if (!results.top.length) {
    return (
      <div className="mt-10">
        <ComingSoon count={0} product={product} />
      </div>
    );
  }
  return (
    <div className="mt-8">
      <p className="text-sm text-muted">
        {results.considered} creators match your picks, and {results.relevant}{" "}
        of them make content close to your product. Only those are shown. These
        are the top {results.top.length} by Kindred Score: how close their
        content is to your product, how well their audience matches your buyers,
        whether they show up on camera, and their engagement and reach.
        {results.top.some((c) => c.unmet?.length) &&
          " Few creators matched every choice, so we looked a little wider; those creators say which choice they miss."}
      </p>
      {results.top.length < FEW_FITS && (
        <div className="mt-6">
          <ComingSoon count={results.top.length} product={product} />
        </div>
      )}
      <ol className="mt-6 grid gap-4 md:grid-cols-2">
        {results.top.map((c, i) => {
          const card = instagramCard(c.username, locked);
          return (
            <li
              key={c.username}
              onClick={card.onClick}
              className={`card rise flex flex-col p-5 md:p-6 ${card.className ?? ""}`}
              style={{ ["--i" as string]: Math.min(i, 8) }}
            >
              <div className="flex items-start gap-4">
                <span className="num-apple w-6 pt-1 text-sm font-semibold text-muted">
                  {i + 1}
                </span>
                <Avatar
                  src={photos[c.username]}
                  name={c.username}
                  size={56}
                  locked={locked}
                />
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
                      href={`https://www.instagram.com/${encodeURIComponent(c.username)}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-lg font-semibold hover:text-accent-text"
                    >
                      @{c.username}
                    </a>
                  )}
                  <p className="mt-0.5 text-sm text-muted">
                    {[CREATOR[c.creator_gender ?? ""], c.category]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="num-apple text-3xl font-bold">{c.score}</p>
                  <p className="text-xs text-muted">Kindred Score</p>
                </div>
              </div>

              <Unmet items={c.unmet} />
              {c.label && (
                <p className="mt-4 rounded-[12px] bg-surface-2 px-3 py-2 text-sm text-muted">
                  {c.label}
                </p>
              )}
              {c.niche && (
                <p className="mt-4 text-sm font-semibold capitalize">
                  {c.niche}
                </p>
              )}
              {c.about && (
                <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">
                  {c.about}
                </p>
              )}
              {c.reasons.length > 0 && (
                <ul className="mt-3 grid gap-1 text-sm">
                  {c.reasons.map((r) => (
                    <li key={r} className="flex gap-2">
                      <span className="text-accent-text" aria-hidden>
                        +
                      </span>
                      {r}
                    </li>
                  ))}
                </ul>
              )}

              <FitReels reels={c.reels} />

              <CreatorStats c={c} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
