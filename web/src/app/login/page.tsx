import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { BackLink } from "@/components/BackLink";
import { GoogleButton } from "@/components/GoogleButton";
import { safeNext } from "@/lib/auth";
import { Highlight } from "@/components/motion/Highlight";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  signin: "Google sign-in did not finish. Please try again.",
  link: "That sign-in link has expired or was already used. Please sign in again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, "/dashboard");
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  return (
    <div className="grid min-h-[100dvh] md:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-6 md:px-12">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <BackLink />
        </div>
        <div className="my-auto w-full max-w-sm py-16">
          {/* Two ways in (user, 2026-12-11: "jab main sign in karun, tabhi bhi do option aane chahiye: as a brand ya as a
              creator"): brands with Google, creators with Instagram (Meta login, same as /creators). */}
          <h1 className="display text-[52px] md:text-[72px]">
            Sign in to <Highlight>Kindred</Highlight>
          </h1>
          <p className="mt-3 leading-relaxed text-muted">Pick how you use Kindred.</p>

          <section className="mt-8" aria-labelledby="as-brand">
            <p id="as-brand" className="eyebrow">As a brand</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">Find creators who fit. Your searches stay private to you.</p>
            <div className="mt-3">
              <GoogleButton next={next} />
            </div>
            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-accent-soft p-3.5 text-sm text-accent-text">
                {error}
              </p>
            )}
          </section>

          <div className="my-7 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>

          <section aria-labelledby="as-creator">
            <p id="as-creator" className="eyebrow">As a creator</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">Get found by brands that fit you.</p>
            <a href="/api/creator/instagram/start" className="btn btn-ghost mt-3 h-[52px] w-full px-6 text-base">
              <InstagramIcon /> Continue with Instagram
            </a>
          </section>

          <p className="mt-8 text-sm leading-relaxed text-muted">
            We only read your name, email and photo from Google, or your profile and audience from Instagram. We never
            post anything.
          </p>
        </div>
      </div>
      {/* Redesign 2026-12-09: an Espresso panel (Persimmon only as a small accent), no "small brands" wording. */}
      <aside className="relative hidden overflow-hidden bg-espresso text-espresso-ink md:block" aria-hidden>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(640px_320px_at_100%_0%,rgb(228_100_58/0.2),transparent_65%)]" />
        <div className="absolute inset-0 flex flex-col justify-end p-12">
          <p className="eyebrow text-espresso-ink/70">Built for India&rsquo;s rising brands</p>
          <p className="display mt-5 max-w-[12ch] text-[56px] lg:text-[80px]">
            Creators who <span className="text-accent">fit</span> your brand
          </p>
        </div>
      </aside>
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
