import { NextResponse, type NextRequest } from "next/server";
import { deleteByMeta } from "@/lib/creator/accounts";
import { parseSignedRequest } from "@/lib/creator/secure";
import { publicOrigin } from "@/lib/origin";

/**
 * POST /api/creator/instagram/data-deletion  (Meta's "Data Deletion Request URL").
 * Body: signed_request (form field). Verified with the app secret, then the creator's account, token, audience and
 * settings are deleted. Answers {url, confirmation_code} as Meta requires. Exempt from the same-origin check in
 * proxy.ts because Meta's servers send it; the signature is the check.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const p = parseSignedRequest(form?.get("signed_request"));
  if (!p?.user_id) return NextResponse.json({ error: "invalid signed_request" }, { status: 400 });
  const code = await deleteByMeta(String(p.user_id));
  return NextResponse.json({ url: `${publicOrigin(req)}/creator/deletion?code=${code}`, confirmation_code: code });
}
