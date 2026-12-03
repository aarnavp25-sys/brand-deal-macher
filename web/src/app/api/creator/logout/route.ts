import { NextResponse } from "next/server";
import { CREATOR_COOKIE } from "@/lib/creator/secure";

/** POST /api/creator/logout: ends the creator session on this browser. */
export async function POST() {
  const r = NextResponse.json({ ok: true });
  r.cookies.delete(CREATOR_COOKIE);
  return r;
}
