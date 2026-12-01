import { NextResponse } from "next/server";
import { adminApi } from "@/lib/admin/auth";
import { loadCreatorFull } from "@/lib/admin/board";

const noStore = { "Cache-Control": "no-store" };

/** GET /api/admin/creators/:username: one creator in full, for the drawer on /admin/creators. Owner with an admin
 *  session only; everyone else gets 404 (lib/admin/auth.ts). */
export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  if (!(await adminApi())) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const { username } = await params;
  const c = await loadCreatorFull(decodeURIComponent(username).toLowerCase());
  if (!c) return NextResponse.json({ error: "No such creator" }, { status: 404, headers: noStore });
  return NextResponse.json(c, { headers: noStore });
}
