import { handleCreator } from "@/lib/creator/api";
import { deleteByCreator } from "@/lib/creator/accounts";
import { CREATOR_COOKIE } from "@/lib/creator/secure";

/** POST /api/creator/delete: the creator's "Delete my data". Deletes account, token, audience and settings, keeps
 *  them off brand results, and signs them out. */
export async function POST() {
  const res = await handleCreator(async (acc) => ({ code: await deleteByCreator(acc.id) }));
  if (res.ok) res.cookies.delete(CREATOR_COOKIE);
  return res;
}
