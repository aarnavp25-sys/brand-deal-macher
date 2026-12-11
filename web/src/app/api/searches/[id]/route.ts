import { handle } from "@/lib/api";
import { UserError } from "@/lib/errors";
import { deleteSearch, getSearch } from "@/lib/searches";
import { chatView } from "@/lib/chat-view";

/** GET /api/searches/:id: the brand's own chat as it is saved now. The chat uses it to catch up when an answer request
 *  failed or took too long (the server may have saved the next question anyway), instead of sitting stuck. */
export async function GET(_req: Request, ctx: RouteContext<"/api/searches/[id]">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const search = await getSearch(brand.id, id);
    if (!search) throw new UserError("That search was not found.", 404);
    return chatView(search);
  });
}

/** DELETE /api/searches/:id: remove one of the brand's own searches. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/searches/[id]">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    await deleteSearch(brand.id, id);
    return { ok: true };
  });
}
