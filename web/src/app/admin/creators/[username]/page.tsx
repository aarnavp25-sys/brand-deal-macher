import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { loadCreatorFull } from "@/lib/admin/board";
import { CreatorDetail } from "../CreatorDetail";

/** One creator on its own page (links from searches and added creators); the same view as the drawer on /admin/creators. */
export default async function AdminCreator({ params }: { params: Promise<{ username: string }> }) {
  await requireAdmin();
  const { username } = await params;
  const c = await loadCreatorFull(decodeURIComponent(username).toLowerCase());
  if (!c) notFound();
  return (
    <div className="-mx-5 md:-mx-8">
      <p className="mb-2 px-6 text-sm">
        <Link href="/admin/creators" className="text-muted hover:text-ink">
          ← All creators
        </Link>
      </p>
      <CreatorDetail c={c} />
    </div>
  );
}
