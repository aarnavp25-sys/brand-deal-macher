import Link from "next/link";

/**
 * "The Fit" mark (2026-12-01): a stencil K cut in two — the stem is the brand, the arms are the creator — with a
 * Persimmon dot in the gap where they meet. This is the heavier small-size cut (for 64 px and below).
 */
export function KMark({ size = 28, ink = "currentColor", dot = "var(--accent)" }: { size?: number; ink?: string; dot?: string }) {
  return (
    <svg width={size * 0.9} height={size} viewBox="0 0 108 120" aria-hidden="true" focusable="false">
      <g fill={ink}>
        <rect x="10" y="12" width="24" height="96" />
        <rect x="2" y="12" width="42" height="8" />
        <rect x="2" y="100" width="42" height="8" />
        <polygon points="52,61 84,17 97,17 68.3,56.5 104,100 84,100" />
        <rect x="76" y="12" width="28" height="8" />
        <rect x="78" y="100" width="30" height="8" />
      </g>
      <circle cx="43" cy="61" r="7.5" fill={dot} />
    </svg>
  );
}

/** The "Kindred" wordmark (Bodoni Moda, as on the home page since 2026-12-11). tone="light" for Neel surfaces. */
// No logo mark anywhere (user, 2026-12-09: "jahan pe bhi logo hai, wo sab jagah logo hata dein. Logo nahi chahiye"):
// `mark` is ignored and only the KINDRED wordmark shows.
export function Logo({ href = "/", tone = "dark" }: { href?: string; tone?: "dark" | "light"; mark?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2.5 ${tone === "light" ? "text-espresso-ink" : "text-ink"}`}
      aria-label="Kindred home"
    >
      <span className="font-display text-[1.6rem] font-medium leading-none">Kindred</span>
    </Link>
  );
}
