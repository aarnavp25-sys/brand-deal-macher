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
