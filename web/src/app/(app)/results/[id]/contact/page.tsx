import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireBrand } from "@/lib/auth";
import { getSearch } from "@/lib/searches";
import { NEW_PER_DAY, brandSentToday, getGmail, lastOffer, targets, tracker } from "@/lib/outreach";
import { gmailConfigured } from "@/lib/outreach/secure";
import { Outreach } from "@/components/outreach/Outreach";
import { lowerFirst } from "@/lib/outreach/compose";

export const metadata: Metadata = { title: "Contact creators" };

/** /results/:id/contact: write one offer, check each email, send them from the brand's own Gmail, track replies. */
export default async function ContactPage({ params, searchParams }: PageProps<"/results/[id]/contact">) {
  const { id } = await params;
  const brand = await requireBrand(`/results/${id}/contact`);
  const search = await getSearch(brand.id, id);
  if (!search) notFound();
  if (search.status !== "done" || !search.results) redirect(`/find/${id}`);
  const [t, gmail, messages, sent, last] = await Promise.all([
    targets(brand.id, id),
    getGmail(brand.id),
    tracker(brand.id, id),
    brandSentToday(brand.id),
    lastOffer(brand.id),
  ]);
  const sp = await searchParams;
  const g = sp.gmail;
  // ?pick=a,b: creators the chat agent pre-selected (lib/agent open_outreach); only creators of this search count
  const pick = typeof sp.pick === "string" ? sp.pick.toLowerCase().split(",").slice(0, 20) : [];
  const picked = t.list.filter((x) => pick.includes(x.username.toLowerCase())).map((x) => x.username);
  return (
    <div>
      <Link href={`/results/${id}`} className="text-sm text-muted hover:text-ink">
        Back to creators
      </Link>
      <h1 className="display mt-3 text-3xl font-extrabold md:text-4xl">Contact creators</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Write your offer once. Kindred fills in each creator&rsquo;s email, you check it, and it goes out from your own Gmail.
        Replies land in your inbox.
      </p>
      <Outreach
        searchId={id}
        initial={{ gmail, targets: t.list, messages, sent_today: sent, per_day: NEW_PER_DAY }}
        defaults={{
          brand: last?.brand || t.brandName,
          sender: last?.sender || (brand.chatName || brand.name || "").split(" ")[0],
          website: last?.website ?? "",
          kind: last?.kind ?? "paid",
          budget: last?.budget ?? "",
          deliverables: last?.deliverables ?? "",
          product: lowerFirst(t.product),
        }}
        setup={gmailConfigured()}
        gmailResult={typeof g === "string" ? g : null}
        preselect={picked}
      />
    </div>
  );
}
