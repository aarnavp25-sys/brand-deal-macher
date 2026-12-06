import { handle } from "@/lib/api";
import { getSearch } from "@/lib/searches";
import { UserError } from "@/lib/errors";
import { tunnelPhotos } from "@/lib/tunnel";

/** GET /api/searches/:id/tunnel: photos for the search-loading tunnel (Unsplash, picked from this brand's brief). */
export async function GET(_req: Request, ctx: RouteContext<"/api/searches/[id]/tunnel">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const s = await getSearch(brand.id, id);
    if (!s) throw new UserError("That search was not found.", 404);
    return tunnelPhotos(s.brief ?? {});
  });
}
