import Link from "next/link";

/**
 * Shown when few or no creators fit a search (user, 2026-12-01: "jab results mai kam creators ho toh koi cools sa
 * message aaye ki ye get this soons"). Kindred never pads results with creators who don't fit, so a thin result is
 * said plainly and positively: more creators are joining. Espresso card, one small Persimmon accent.
 */
export const FEW_FITS = 5;

export function ComingSoon({ count, product, category }: { count: number; product: string; category?: string | null }) {
  // "lifestyle creators" says nothing about the product, so Lifestyle gets the general line
  const what = category && category !== "Lifestyle & Daily Vlog" ? category.split(" & ")[0].toLowerCase() : null;
  return (
    <section className="card rise border-espresso bg-espresso p-7 text-espresso-ink md:p-9" aria-labelledby="coming-soon">
      <p className="mono flex items-center gap-2 text-xs uppercase tracking-[0.12em] opacity-80">
        <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden /> Coming soon
      </p>
      <h2 id="coming-soon" className="display mt-3 text-3xl md:text-4xl">
        {count === 0 ? "We're getting this one soon." : "More creators are on their way."}
      </h2>
      <p className="mt-3 max-w-[60ch] leading-relaxed opacity-85">
        {count === 0
          ? `No creator on Kindred fits your ${product} well yet, and we won't show you ones who don't.`
          : `${count === 1 ? "This creator fits" : `These ${count} creators fit`} your ${product} well today, and we only show real fits.`}{" "}
        {what ? `We're adding new ${what} creators every week, so more are coming soon.` : "New creators join Kindred every week, so more are coming soon."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/find" className="btn btn-accent h-11 px-6">
          Try a wider search
        </Link>
        <Link href="/dashboard" className="btn h-11 border border-white/25 px-6 text-espresso-ink hover:bg-white/10">
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}
