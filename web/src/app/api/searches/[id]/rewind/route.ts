import { handle, jsonBody } from "@/lib/api";
import { rewind } from "@/lib/searches";
import { chatView } from "@/lib/chat-view";

/** POST /api/searches/:id/rewind  { at }: go back to the answer at message index `at` so it can be changed. */
export async function POST(req: Request, ctx: RouteContext<"/api/searches/[id]/rewind">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const body = await jsonBody(req);
    return chatView(await rewind(brand.id, id, body.at));
  });
}
