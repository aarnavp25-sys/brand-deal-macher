import type { Metadata } from "next";
import { CreatorShell } from "@/components/creator/CreatorShell";
import { deletionStatus } from "@/lib/creator/accounts";

export const metadata: Metadata = { title: "Data deletion status" };

/** Status page for a deletion request (linked from Meta's data deletion callback and the creator's own delete). */
export default async function DeletionStatusPage({ searchParams }: PageProps<"/creator/deletion">) {
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code : "";
  const s = code ? await deletionStatus(code) : null;
  return (
    <CreatorShell>
      <h1 className="display text-3xl font-extrabold md:text-4xl">Data deletion</h1>
      {s ? (
        <p className="mt-4 max-w-xl leading-relaxed">
          Request <span className="mono">{code}</span>:{" "}
          {s.done ? (
            <>done{s.at ? ` on ${new Date(s.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}. Your Instagram connection, audience numbers, contact and settings are deleted from Kindred.</>
          ) : (
            "in progress."
          )}
        </p>
      ) : (
        <p className="mt-4 max-w-xl leading-relaxed text-muted">We couldn&rsquo;t find that request. Check the code and try again.</p>
      )}
    </CreatorShell>
  );
}
