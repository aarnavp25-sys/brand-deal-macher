import { handle } from "@/lib/api";
import { getSearch } from "@/lib/searches";
import { UserError } from "@/lib/errors";
import { sendDue, siteUrl, tracker } from "@/lib/outreach";

// Sends a few emails per call (paced ~1 s apart); the page calls again until the queue is empty.
export const maxDuration = 60;

/** POST /api/outreach/search/:id/send: send this brand's next queued emails (at most 6 per call). */
export async function POST(req: Request, ctx: RouteContext<"/api/outreach/search/[id]/send">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const search = await getSearch(brand.id, id);
    if (!search) throw new UserError("That search was not found.", 404);
    const out = await sendDue({ userId: brand.id, site: siteUrl(new URL(req.url).origin), deadline: Date.now() + 40_000, max: 6, followups: false });
    return { ...out, messages: await tracker(brand.id, id) };
  });
}
