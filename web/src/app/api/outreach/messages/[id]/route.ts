import { handle, jsonBody } from "@/lib/api";
import { markMessage } from "@/lib/outreach";

/** POST /api/outreach/messages/:id  {action: "replied" | "stop_followup" | "retry"}: tracker buttons. */
export async function POST(req: Request, ctx: RouteContext<"/api/outreach/messages/[id]">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const b = await jsonBody(req);
    await markMessage(brand.id, id, b.action);
    return { ok: true };
  });
}
