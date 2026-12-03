import { UserError } from "@/lib/errors";
import { handleCreator } from "@/lib/creator/api";
import { syncFromInstagram } from "@/lib/creator/accounts";

export const maxDuration = 30;

/** POST /api/creator/refresh: pulls profile and audience from Instagram again (at most once an hour). */
export async function POST() {
  return handleCreator(async (acc) => {
    if (acc.status !== "active") throw new UserError("Instagram is disconnected. Sign in with Instagram again.", 409);
    if (acc.last_sync_at && Date.now() - new Date(acc.last_sync_at).getTime() < 3600_000) {
      throw new UserError("Updated less than an hour ago. Try again later.", 429);
    }
    try {
      await syncFromInstagram(acc.id);
    } catch (e) {
      console.error("refresh:", (e as Error).message);
      throw new UserError("Instagram didn't answer. Try again in a bit, or sign in with Instagram again.", 502);
    }
    return { ok: true };
  });
}
