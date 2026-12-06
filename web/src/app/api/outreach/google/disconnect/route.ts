import { handle } from "@/lib/api";
import { disconnectGmail } from "@/lib/outreach";

/** POST /api/outreach/google/disconnect: forget the brand's Gmail and revoke Kindred's access at Google. */
export async function POST() {
  return handle(async (brand) => {
    await disconnectGmail(brand.id);
    return { ok: true };
  });
}
