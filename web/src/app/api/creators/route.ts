import { handle, jsonBody } from "@/lib/api";
import { listSubmissions, submitCreator } from "@/lib/creators";

/** GET /api/creators: the creators this user added, with their status (polled by the Add a creator page). */
export async function GET() {
  return handle(async (brand) => ({ submissions: await listSubmissions(brand.id) }));
}

/** POST /api/creators  { handle }: "Add a creator". Queues the handle, or answers at once if Kindred knows it. */
export async function POST(req: Request) {
  return handle(async (brand) => {
    const body = await jsonBody(req);
    return { submission: await submitCreator(brand.id, body.handle) };
  });
}
