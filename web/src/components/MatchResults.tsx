"use client";
import { ComingSoon, FEW_FITS } from "@/components/ComingSoon";
import { CreatorTable, type Row } from "@/components/CreatorTable";
import type { GroupId, ResultsV4 } from "@/lib/review";

/** AI results (lib/review.ts) as one ranked table by Kindred Score (redesign 2026-12-09). The old three groups become
 *  a short tag on the row: creators who already film the product, or whose regular content is the product's world. */
const TAG: Record<GroupId, string | null> = { specialists: "Already films products like yours", category: null, lifestyle: null };

export function MatchResults({ results, photos, locked = false }: { results: ResultsV4; photos: Record<string, string>; locked?: boolean }) {
  const rows: Row[] = (Object.keys(results.groups) as GroupId[])
    .flatMap((g) => results.groups[g].map((m) => ({ m, g })))
    .sort((a, b) => b.m.score - a.m.score || b.m.followers - a.m.followers)
    .map(({ m, g }) => ({ c: m, score: m.score, why: m.why, tag: TAG[g], reels: m.reels, unmet: m.unmet }));

  return (
    <div className="mt-4">
      {rows.length < FEW_FITS && (
        <div className="mt-6">
          <ComingSoon count={rows.length} product={results.product.product_type} category={results.product.category} />
        </div>
      )}
      {rows.length > 0 && <CreatorTable rows={rows} photos={photos} locked={locked} />}
      <p className="mt-6 max-w-[80ch] text-sm leading-relaxed text-muted">
        We checked {results.checked} creators against their last 12 reels for your {results.product.product_type}
        {results.product.made_for !== "everyone" ? ` (made for ${results.product.made_for})` : ""}.{" "}
        {results.hidden_weak > 0 && `${results.hidden_weak} had no natural spot for it and are hidden. `}
        Kindred Score mixes how well they can sell it with their engagement and reach.
      </p>
    </div>
  );
}
