import type { Metadata } from "next";
import { Legal } from "@/components/creator/Legal";

export const metadata: Metadata = { title: "Delete your data" };

export default function DataDeletionPage() {
  return (
    <Legal title="Delete your data">
      <h2>Creators who signed in with Instagram</h2>
      <ul>
        <li>On Kindred: open your <a className="underline" href="/creator">creator dashboard</a> and choose &ldquo;Delete my data&rdquo;.</li>
        <li>
          On Instagram: Settings → Website permissions → Apps and websites → remove Kindred. Meta then tells Kindred,
          and we delete your Instagram connection, audience numbers, contact and settings.
        </li>
      </ul>
      <p>You get a confirmation code, and the status page shows when the deletion is done.</p>
      <h2>Brands</h2>
      <p>Delete any search from your dashboard. To delete your whole account, contact us below.</p>
    </Legal>
  );
}
