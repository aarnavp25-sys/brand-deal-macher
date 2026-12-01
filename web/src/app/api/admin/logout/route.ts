import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/admin/auth";

/** POST /api/admin/logout: ends the admin session (the Google sign-in stays). */
export async function POST() {
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0 });
  return res;
}
