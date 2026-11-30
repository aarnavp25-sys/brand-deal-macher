import type { Metadata } from "next";
import { AddCreator } from "@/components/AddCreator";
import { requireBrand } from "@/lib/auth";
import { listSubmissions } from "@/lib/creators";

export const metadata: Metadata = { title: "Add a creator" };

/** "Add a creator" (user, 2026-11-30): anyone signed in suggests a handle; the worker checks it and lists it if it fits. */
export default async function AddCreatorPage() {
  const brand = await requireBrand("/add-creator");
  const submissions = await listSubmissions(brand.id);
  return (
    <div className="mx-auto max-w-3xl">
      <p className="mono text-sm font-semibold uppercase tracking-[0.08em] text-accent-text">Add a creator</p>
      <h1 className="display mt-2 text-4xl font-extrabold md:text-5xl">Know a creator who belongs here?</h1>
      <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">
        Drop their handle. Kindred reads their profile and watches their last 12 reels, then lists them if they fit.
      </p>
      <div className="mt-8">
        <AddCreator initial={submissions} />
      </div>
    </div>
  );
}
