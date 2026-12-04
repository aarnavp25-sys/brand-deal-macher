import type { Metadata } from "next";
import Link from "next/link";
import { CopyLink } from "@/components/creator/CopyLink";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { sessionAccountId } from "@/lib/creator/secure";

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
];

/** "For creators" (user, 2026-12-04): Instagram sign-in only, through Meta's official login. */
export default async function CreatorsPage({ searchParams }: PageProps<"/creators">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const signedIn = Boolean(await sessionAccountId());
  // Opened by itself when the creator comes back from Meta without finishing (most often the Facebook-side screen).
  const facebookHelp = sp.error === "cancelled" || sp.error === "no_account";

  return (
    <CreatorShell>
      <p className="label">For creators</p>
      <h1 className="display mt-3 max-w-[18ch] text-4xl font-extrabold md:text-6xl">Get found by brands that actually fit you.</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
        Kindred helps small Indian brands find growing creators like you, from what you really post. Sign in with
        Instagram to claim your profile.
      </p>

      {error && (
        <p role="alert" className="mt-6 max-w-xl rounded-[12px] border border-line bg-surface p-3 text-sm text-accent-text">
          {error}
        </p>
      )}

      <div className="mt-8 max-w-xl rounded-[22px] bg-espresso p-6 text-espresso-ink md:p-8">
        {signedIn ? (
          <Link href="/creator" className="btn btn-accent h-12 px-6 text-base">
            Go to your dashboard →
          </Link>
        ) : (
          <a href="/api/creator/instagram/start" className="btn btn-accent h-12 px-6 text-base">
            Continue with Instagram
          </a>
        )}
        <p className="mt-4 text-sm leading-relaxed opacity-80">
          Instagram&rsquo;s official Meta login opens. It says &ldquo;Meta Business Suite&rdquo;, that&rsquo;s normal. Kindred
          only reads your profile and audience insights. We never post, message or change anything.
        </p>
        {!signedIn && (
          <p className="mt-3 text-sm leading-relaxed opacity-80">
            Facebook asks for a business portfolio? Tap your profile at the top right → <b>Add another account</b> →{" "}
            <b>Continue with Instagram</b>.
          </p>
        )}
      </div>

      {!signedIn && (
        <details id="facebook-help" open={facebookHelp} className="card mt-6 max-w-xl p-5">
          <summary className="cursor-pointer font-semibold">Facebook opened instead of Instagram?</summary>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            If you&rsquo;re logged in to Facebook in this browser, Meta opens the Facebook side and asks for an
            &ldquo;Instagram Pro account in your business portfolio&rdquo;. You don&rsquo;t need one. Switch to the
            Instagram side:
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
            <li>Tap <b>Continue with Instagram</b> above.</li>
            <li>On Meta&rsquo;s screen, tap your profile picture at the <b>top right</b> → <b>Add another account</b>. This only logs you out of Facebook in this browser.</li>
            <li>Choose <b>Continue with Instagram</b> and log in. Meta brings you back to Kindred.</li>
          </ol>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Or open this page in a private window (Facebook isn&rsquo;t logged in there). On a phone, if it gets stuck
            inside the Instagram app, open it in Chrome or Safari.
          </p>
          <div className="mt-3">
            <CopyLink />
          </div>
        </details>
      )}

      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {BENEFITS.map(([t, d]) => (
          <div key={t} className="card p-5">
            <h2 className="text-lg font-semibold">{t}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
          </div>
        ))}
      </div>

      <details className="card mt-8 max-w-xl p-5">
        <summary className="cursor-pointer font-semibold">Personal account? Switch to Creator in 1 minute</summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
          <li>Open Instagram and go to your profile.</li>
          <li>Tap ☰, then Settings → <b>Account type and tools</b>.</li>
          <li>Tap <b>Switch to professional account</b> and choose <b>Creator</b>.</li>
          <li>It&rsquo;s free, and you can switch back any time. Then come back and continue with Instagram.</li>
        </ol>
      </details>

      <p className="mt-8 max-w-xl text-sm leading-relaxed text-muted">
        Kindred lists public, India-based creators with 5K to 100K followers and a reel in the last 45 days.
      </p>
    </CreatorShell>
  );
}
