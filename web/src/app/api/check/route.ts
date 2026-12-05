import { handle, jsonBody } from "@/lib/api";
import { startCheck } from "@/lib/check";

/** POST /api/check  { handle, refresh? }: "Check any creator". Ready at once when Kindred has the account; otherwise
 *  the handle is queued for the Mac worker and the page polls GET /api/check/:username. */
export async function POST(req: Request) {
  return handle(async (brand) => {
    const body = await jsonBody(req);
    return startCheck(brand.id, body.handle, body.refresh === true);
  });
}
