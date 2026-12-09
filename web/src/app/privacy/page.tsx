import type { Metadata } from "next";
import { Legal } from "@/components/creator/Legal";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <Legal title="Privacy policy">
      <p>Kindred helps small Indian brands find growing Instagram creators. This page says what we collect and why.</p>
      <h2>Brands</h2>
      <ul>
        <li>Google sign-in: your name, email and profile photo, to keep your searches private to you.</li>
        <li>What you type in a search, and the results, saved to your account until you delete them.</li>
        <li>
          If you connect Gmail to contact creators: your Gmail address and a Google access token, stored encrypted. Kindred
          uses it only to send the emails you write and approve, from your own account, plus one follow-up you can stop.
          Kindred can only send; it cannot read your inbox. The offers you write and each email&rsquo;s status are saved
          to your account. Disconnect any time on the contact page or in your Google Account → Security → Third-party
          access.
        </li>
        <li>
          If you use the microphone in the chat: your voice clip is sent through OpenRouter to Google&rsquo;s Gemini only to
          turn it into text, which appears in the chat box for you to check before sending. Kindred does not store the audio.
        </li>
        <li>
          Kindred&rsquo;s use of information received from Google APIs adheres to the{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </li>
      </ul>
      <h2>Creators</h2>
      <ul>
        <li>Public Instagram data: profile, follower count and public reels, used to understand what a creator makes.</li>
        <li>
          If you sign in with Instagram (Meta&rsquo;s official login): your Instagram professional account id, username,
          name, profile photo, follower and post counts, and audience insights (age, gender, cities, countries). We
          store the access token encrypted and use it only to read these.
        </li>
        <li>What you choose on your dashboard: contact email, WhatsApp number, offer and audience consents, whether you are open to barter collabs, preferences.</li>
        <li>
          Brand emails: a brand can email a collab offer to the email in your Instagram bio (or the one on your dashboard)
          from the brand&rsquo;s own Gmail. Every email has a link to stop all brand emails sent through Kindred; we keep
          that address on a do-not-email list. Creators who sign in get brand emails only if they turn on &ldquo;Send me
          brand offers by email&rdquo;.
        </li>
      </ul>
      <h2>What brands see</h2>
      <p>
        Brands see a creator&rsquo;s public numbers and reels. A signed-in creator&rsquo;s audience insights and chosen
        contact are shown only if the creator turns that on. Creators see how many brand searches showed them, by kind
        of brand, never the brand&rsquo;s name.
      </p>
      <h2>What we never do</h2>
      <ul>
        <li>We never post, message, follow or change anything on Instagram.</li>
        <li>We never sell your data.</li>
      </ul>
      <h2>Deleting your data</h2>
      <p>
        Creators: use &ldquo;Delete my data&rdquo; on the creator dashboard, or remove Kindred in Instagram → Settings →
        Website permissions → Apps and websites. Brands can delete any search from their dashboard. See{" "}
        <a className="underline" href="/data-deletion">Delete your data</a>.
      </p>
    </Legal>
  );
}
