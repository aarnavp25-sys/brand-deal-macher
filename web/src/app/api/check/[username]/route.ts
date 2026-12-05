import { handle } from "@/lib/api";
import { checkState } from "@/lib/check";
import { normalizeHandle } from "@/lib/creators";

/** GET /api/check/:username: where a check stands (polled every few seconds by the /check page while it runs). */
export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  return handle(async () => {
    const { username } = await params;
    return checkState(normalizeHandle(decodeURIComponent(username)));
  });
}
