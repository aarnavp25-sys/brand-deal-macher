import { NextResponse, type NextRequest } from "next/server";
import { disconnectByMeta } from "@/lib/creator/accounts";
import { parseSignedRequest } from "@/lib/creator/secure";

/**
 * POST /api/creator/instagram/deauthorize  (Meta's "Deauthorize callback URL": the creator removed Kindred from their
 * Meta settings). The token is dropped at once. Exempt from the same-origin check in proxy.ts; the signature is the check.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const p = parseSignedRequest(form?.get("signed_request"));
  if (!p?.user_id) return NextResponse.json({ error: "invalid signed_request" }, { status: 400 });
  await disconnectByMeta(String(p.user_id));
  return NextResponse.json({ ok: true });
}
