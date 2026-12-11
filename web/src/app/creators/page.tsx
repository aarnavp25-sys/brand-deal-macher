import type { Metadata } from "next";
import Link from "next/link";
import { CopyLink } from "@/components/creator/CopyLink";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { sessionAccountId } from "@/lib/creator/secure";
import { Highlight } from "@/components/motion/Highlight";

export const metadata: Metadata = { title: "For creators" };

const ERRORS: Record<string, string> = {
  cancelled:
    "No problem. If Facebook asked you for a business portfolio, follow \"Facebook opened instead of Instagram?\" below.",
  expired: "That sign-in took too long or was opened twice. Please try again.",
  no_account:
    "We couldn't find an Instagram Creator account in that sign-in. Kindred needs a Creator (professional) account, and you need to sign in on the Instagram side, see the steps below.",
  meta: "Instagram didn't let the sign-in finish. Please try again in a minute.",
  setup: "Creator sign-in isn't switched on yet. Please check back soon.",
};

const BENEFITS = [
  ["Verified badge", "Brands see that the account is really yours, so they trust you more."],
  ["Brand interest", "See how many brand searches you showed up in, by type of brand. Brand names stay private."],
  ["Your contact, your rules", "Choose the email brands see, and whether brand offers can reach you."],
  ["Who can join", "Public, India-based creators with 5K to 100K followers and a reel in the last 45 days."],
];

/** "For creators" (user, 2026-12-04): Instagram sign-in only, through Meta's official login. */
export default async function CreatorsPage({ searchParams }: PageProps<"/creators">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const signedIn = Boolean(await sessionAccountId());
  // Opened by itself when the creator comes back from Meta without finishing (most often the Facebook-side screen).
  const facebookHelp = sp.error === "cancelled" || sp.error === "no_account";

  return (
    <CreatorShell world={6} veil={0.45}>
      <section className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div>
          <p className="eyebrow">For creators</p>
          <h1 className="display mt-6 text-[64px] md:text-[120px]">
            Get found by brands that <Highlight delay={0.5}>fit you</Highlight>
          </h1>
          <p className="mt-6 max-w-[34ch] text-xl leading-relaxed text-muted">
            Kindred helps India&rsquo;s rising brands find growing creators like you, from what you really post.
          </p>

          {error && (
            <p role="alert" className="mt-6 max-w-xl rounded-xl bg-accent-soft p-3.5 text-sm text-accent-text">
              {error}
            </p>
          )}

          <div className="mt-8">
            {signedIn ? (
              <Link href="/creator" className="btn btn-primary h-[52px] px-7 text-base">
                Go to your dashboard →
              </Link>
            ) : (
              <a href="/api/creator/instagram/start" className="btn btn-primary h-[52px] px-7 text-base">
                <InstagramIcon /> Continue with Instagram
              </a>
            )}
          </div>
          <p className="mt-4 max-w-[48ch] text-sm leading-relaxed text-muted">
            Instagram&rsquo;s official Meta login opens (it may say &ldquo;Meta Business Suite&rdquo;, that&rsquo;s normal). Kindred only reads your
            profile and audience insights. We never post, message or change anything.
          </p>
        </div>

        {/* What a creator sees after signing in; sample values, labelled as a sample. */}
        <div className="rounded-[32px] bg-espresso p-6 md:p-8" aria-label="Sample creator dashboard">
          <p className="mono mb-4 text-[11px] uppercase tracking-[0.1em] text-espresso-ink/70">Sample creator dashboard</p>
          <div className="rounded-[22px] bg-bg p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-[#85592F] font-bold text-espresso-ink">YH</span>
              <div>
                <p className="font-semibold">@your.handle</p>
                <p className="text-sm font-semibold text-ok">● Verified on Kindred</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-surface p-4">
                <p className="num-apple text-4xl font-bold">14</p>
                <p className="mt-1.5 text-[13px] leading-snug text-muted">brand searches showed you this month</p>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <p className="num-apple text-4xl font-bold">3</p>
                <p className="mt-1.5 text-[13px] leading-snug text-muted">kinds of brands looking: fashion, beauty, cafés</p>
              </div>
            </div>
            <ul className="mt-4 text-[15px]">
              {[
                ["Open to barter (gifted product)", true],
                ["Show my audience to brands", true],
                ["Brand offers by email", false],
              ].map(([t, on]) => (
                <li key={t as string} className="flex items-center justify-between border-t border-line py-3.5">
                  {t}
                  <span className={`relative h-6 w-[42px] rounded-full ${on ? "bg-espresso" : "bg-line"}`} aria-hidden>
                    <span className={`absolute top-[3px] size-[18px] rounded-full ${on ? "right-[3px] bg-accent" : "left-[3px] bg-white"}`} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-28 grid gap-12 lg:grid-cols-[380px_1fr] lg:gap-20">
        <div>
          <h2 className="display text-[56px] md:text-[64px]">What you get</h2>
          {!signedIn && (
            <div className="mt-7 grid gap-2.5">
              <details id="facebook-help" open={facebookHelp} className="group rounded-2xl bg-surface p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  Facebook opened instead of Instagram? <span className="text-muted transition-transform group-open:rotate-90">→</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  If you&rsquo;re logged in to Facebook in this browser, Meta opens the Facebook side and asks for an &ldquo;Instagram Pro account in
                  your business portfolio&rdquo;. You don&rsquo;t need one. Switch to the Instagram side:
                </p>
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
                  <li>Tap <b>Continue with Instagram</b> above.</li>
                  <li>On Meta&rsquo;s screen, tap your profile picture at the <b>top right</b> → <b>Add another account</b>. This only logs you out of Facebook in this browser.</li>
                  <li>Choose <b>Continue with Instagram</b> and log in. Meta brings you back to Kindred.</li>
                </ol>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  Or open this page in a private window (Facebook isn&rsquo;t logged in there). On a phone, if it gets stuck inside the Instagram app,
                  open it in Chrome or Safari.
                </p>
                <div className="mt-3">
                  <CopyLink />
                </div>
              </details>
              <details className="group rounded-2xl bg-surface p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  Personal account? Switch to Creator in 1 minute <span className="text-muted transition-transform group-open:rotate-90">→</span>
                </summary>
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
                  <li>Open Instagram and go to your profile.</li>
                  <li>Tap ☰, then Settings → <b>Account type and tools</b>.</li>
                  <li>Tap <b>Switch to professional account</b> and choose <b>Creator</b>.</li>
                  <li>It&rsquo;s free, and you can switch back any time. Then come back and continue with Instagram.</li>
                </ol>
              </details>
            </div>
          )}
        </div>
        <ol className="border-b border-line">
          {BENEFITS.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[56px_1fr] border-t border-line py-6">
              <span className="mono pt-1 text-[13px] text-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <h3 className="title text-[21px]">{t}</h3>
                <p className="mt-1.5 leading-relaxed text-muted">{d}</p>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </CreatorShell>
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
