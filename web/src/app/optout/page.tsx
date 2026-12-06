import type { Metadata } from "next";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { OptoutButton } from "@/components/outreach/OptoutButton";
import { isOptedOut } from "@/lib/outreach";
import { readOptoutToken } from "@/lib/outreach/secure";

export const metadata: Metadata = { title: "Stop brand emails", robots: { index: false } };

/** /optout?t=<token>: the link under every brand email sent through Kindred. Asks once, then stops all of them. */
export default async function OptoutPage({ searchParams }: PageProps<"/optout">) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const email = readOptoutToken(token);
  const done = email ? await isOptedOut(email) : false;
  return (
    <CreatorShell>
      <div className="max-w-xl">
        <h1 className="display text-3xl font-extrabold md:text-4xl">Stop brand emails</h1>
        {!email ? (
          <p className="mt-4 leading-relaxed text-muted">This link is not valid. Open the link from the email again.</p>
        ) : (
          <>
            <p className="mt-4 leading-relaxed">
              Brands on Kindred email collab offers from their own Gmail. Stop all of them for <span className="font-semibold break-all">{email}</span>?
            </p>
            <OptoutButton token={token} done={done} />
          </>
        )}
      </div>
    </CreatorShell>
  );
}
