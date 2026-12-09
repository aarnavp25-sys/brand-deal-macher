"use client";
import { ComingSoon, FEW_FITS } from "@/components/ComingSoon";
import { CreatorTable, type Row } from "@/components/CreatorTable";
import type { ResultsV5 } from "@/lib/rank";

/** Code-only results (lib/rank.ts) in the same ranked table as the AI results (redesign 2026-12-09). */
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
  const rows: Row[] = results.top.map((c) => ({
    c,
    score: c.score,
    why: c.reasons.join(" · "),
    reels: c.reels,
    unmet: c.unmet,
    note: [c.niche ? `Niche: ${c.niche}` : null, c.label].filter(Boolean).join(" · ") || null,
  }));
  return (
    <div className="mt-4">
      {results.top.length < FEW_FITS && (
        <div className="mt-6">
          <ComingSoon count={results.top.length} product={product} />
        </div>
      )}
      <CreatorTable rows={rows} photos={photos} locked={locked} />
      <p className="mt-6 max-w-[80ch] text-sm leading-relaxed text-muted">
        {results.considered} creators match your picks, and {results.relevant} of them make content close to your product. Only those are shown,
        ranked by Kindred Score: how close their content is to your product, how well their audience matches your buyers, whether they show up on
        camera, and their engagement and reach.
      </p>
    </div>
  );
}
