import type { Metadata } from "next";
import { Legal } from "@/components/creator/Legal";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <Legal title="Terms">
      <p>By using Kindred you agree to these terms.</p>
      <h2>The service</h2>
      <p>
        Kindred suggests Instagram creators for a brand&rsquo;s product. Scores and audience numbers are estimates unless
        marked as coming from Instagram. Kindred does not guarantee results from any collaboration.
      </p>
      <h2>Your account</h2>
      <ul>
        <li>Brands sign in with Google; creators sign in with their own Instagram professional account.</li>
        <li>Only sign in with an account that is yours. Don&rsquo;t misuse other people&rsquo;s contact details.</li>
      </ul>
      <h2>Fair use</h2>
      <p>Don&rsquo;t scrape Kindred, spam creators, or try to break or overload the site. We may suspend accounts that do.</p>
      <h2>Changes</h2>
      <p>Kindred is a young product and will change. We&rsquo;ll update this page when these terms change.</p>
    </Legal>
  );
}
