import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  LOCK_MINUTES,
  MAX_FAILS,
  checkPassword,
  logAttempt,
  makeSession,
  ownerBrand,
  passwordConfigured,
  recentFailures,
} from "@/lib/admin/auth";

const noStore = { "Cache-Control": "no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });

/**
 * POST /api/admin/login  { password }
 * Only the owner's Google account reaches the password check; anyone else gets 404 (lib/admin/auth.ts).
 * The proxy already refuses POSTs from other sites (CSRF).
 */
export async function POST(req: Request) {
  const brand = await ownerBrand();
  if (!brand) return notFound();
  if (!passwordConfigured()) {
    return NextResponse.json({ error: "Admin password is not set yet. Run web/db/admin_password.py." }, { status: 503, headers: noStore });
  }

  let fails;
  try {
    fails = await recentFailures();
  } catch {
    return NextResponse.json({ error: "Could not check the login log. Try again in a minute." }, { status: 503, headers: noStore });
  }
  if (fails.unlockAt) {
    const mins = Math.max(1, Math.ceil((fails.unlockAt.getTime() - Date.now()) / 60_000));
    return NextResponse.json(
      { error: `Too many wrong passwords. Locked for ${mins} more minute${mins === 1 ? "" : "s"}.` },
      { status: 429, headers: noStore },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { password?: unknown };
  const pw = typeof body.password === "string" ? body.password : "";
  const ok = pw.length > 0 && pw.length <= 200 && (await checkPassword(pw).catch(() => false));

  try {
    await logAttempt(ok);
  } catch {
    return NextResponse.json({ error: "Could not write the login log. Try again in a minute." }, { status: 503, headers: noStore });
  }

  if (!ok) {
    const left = Math.max(0, MAX_FAILS - fails.count - 1);
    const msg = left > 0 ? `Wrong password. ${left} tr${left === 1 ? "y" : "ies"} left before a ${LOCK_MINUTES}-minute lock.` : `Wrong password. Locked for ${LOCK_MINUTES} minutes.`;
    return NextResponse.json({ error: msg }, { status: 401, headers: noStore });
  }

  const s = makeSession(brand.id);
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  res.cookies.set(ADMIN_COOKIE, s.token, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: s.maxAge });
  return res;
}
