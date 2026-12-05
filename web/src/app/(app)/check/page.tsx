import type { Metadata } from "next";
import { requireBrand } from "@/lib/auth";
import { CheckBox } from "@/components/check/CheckBox";

export const metadata: Metadata = { title: "Check a creator" };

const WHAT = [
  ["Audience health", "Do the views, likes and comments add up for this many followers? Measured signals with the reason, compared with creators of the same size."],
  ["Every number", "Typical views, reach, engagement, comments, how often they post, their best reel."],
  ["What they post", "Kindred's video AI watches their recent reels: topics, formats, languages, who it's made for."],
  ["Past collabs", "Brands seen in their reels, joint posts, and how many reels promote something."],
];

/** "Check any creator" (user, 2026-12-06): type any Instagram handle, get the creator's report. */
export default async function CheckPage() {
  await requireBrand("/check");
  return (
    <div className="mx-auto max-w-4xl">
      <p className="mono text-sm font-semibold uppercase tracking-[0.08em] text-accent-text">Check a creator</p>
      <h1 className="display mt-2 text-4xl font-extrabold md:text-5xl">Is this creator worth it?</h1>
      <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">
        Type any Instagram handle. Creators already on Kindred open at once; for new ones the numbers come in about 2 minutes and the full report in about 4.
      </p>
      <div className="mt-8">
        <CheckBox autoFocus />
      </div>
      <ul className="mt-12 grid gap-3 sm:grid-cols-2">
        {WHAT.map(([t, d]) => (
          <li key={t} className="card p-5">
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 max-w-[70ch] text-sm leading-relaxed text-muted">
        Kindred checks public creator accounts with 5K to 100K followers. It reads public numbers and the reels
        themselves, never captions, private data or follower lists.
      </p>
    </div>
  );
}
