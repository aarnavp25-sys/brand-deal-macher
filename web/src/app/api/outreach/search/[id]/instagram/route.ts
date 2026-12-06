import { handle, jsonBody } from "@/lib/api";
import { recordInstagram } from "@/lib/outreach";

/** POST /api/outreach/search/:id/instagram  {offer, subject, username, text}: the brand copied this creator's DM. */
export async function POST(req: Request, ctx: RouteContext<"/api/outreach/search/[id]/instagram">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const b = await jsonBody(req, 20_000);
    await recordInstagram(brand.id, id, { offer: b.offer, subject: b.subject, username: b.username, text: b.text });
    return { ok: true };
  });
}
