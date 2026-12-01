import "server-only";
import { createHmac, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { type Brand, currentBrand } from "@/lib/auth";
import { admin } from "@/lib/supabase/admin";

/*
  Admin dashboard lock (user, 2026-12-01: "password ke bina nhii khulega ... koi bhii usse access naa kar sake mere
  bina"). Two locks, both checked on the server for every admin page and admin API call:

  1. Google account: the signed-in user's email must be in ADMIN_EMAILS. Everyone else (signed out or another
     account) gets a plain 404, so the page does not even show that it exists.
  2. Password: checked against ADMIN_PASSWORD_HASH (scrypt, set with web/db/admin_password.py; the password itself
     is stored nowhere). A right password gives an 8-hour session cookie, HMAC-signed with ADMIN_SESSION_SECRET and
     bound to the owner's user id. The signing key includes the password hash, so a new password ends every session.
     5 wrong passwords in 15 minutes lock the form for 15 minutes (log: public.admin_login_attempts).

  Missing settings fail closed: without ADMIN_EMAILS nobody passes lock 1, without the hash or secret nobody passes 2.
*/

export const ADMIN_COOKIE = "__Host-kindred_admin";
const SESSION_MS = 8 * 3600 * 1000;
export const MAX_FAILS = 5;
export const LOCK_MINUTES = 15;

function owners(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** The signed-in Google account, only when it is an admin owner. */
export async function ownerBrand(): Promise<Brand | null> {
  const list = owners();
  if (!list.length) return null;
  const brand = await currentBrand();
  if (!brand || !brand.email || !list.includes(brand.email.toLowerCase())) return null;
  return brand;
}

export function passwordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD_HASH && (process.env.ADMIN_SESSION_SECRET ?? "").length >= 32);
}

function signingKey(): string {
  return `${process.env.ADMIN_SESSION_SECRET}|${process.env.ADMIN_PASSWORD_HASH}`;
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

/** Session token: base64url({u: user id, e: expiry ms}) + "." + HMAC. */
export function makeSession(userId: string): { token: string; maxAge: number } {
  const payload = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + SESSION_MS })).toString("base64url");
  return { token: `${payload}.${sign(payload)}`, maxAge: SESSION_MS / 1000 };
}

function validSession(token: string | undefined, userId: string): boolean {
  if (!token || !passwordConfigured()) return false;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return false;
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { u?: string; e?: number };
    return p.u === userId && typeof p.e === "number" && p.e > Date.now();
  } catch {
    return false;
  }
}

export type Gate = { kind: "hidden" } | { kind: "locked"; brand: Brand } | { kind: "open"; brand: Brand };

/** Which state the admin area is in for this visitor. */
export async function adminGate(): Promise<Gate> {
  const brand = await ownerBrand();
  if (!brand) return { kind: "hidden" };
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return validSession(token, brand.id) ? { kind: "open", brand } : { kind: "locked", brand };
}

/** For admin pages under /admin/...: 404 for everyone but the owner, back to the password form without a session. */
export async function requireAdmin(): Promise<Brand> {
  const g = await adminGate();
  if (g.kind === "hidden") notFound();
  if (g.kind === "locked") redirect("/admin");
  return g.brand;
}

/** For admin API routes: the owner with a valid session, or null (the route then answers 404). */
export async function adminApi(): Promise<Brand | null> {
  const g = await adminGate();
  return g.kind === "open" ? g.brand : null;
}

/* ---------- password ---------- */

function scrypt(pw: string, salt: Buffer, len: number, N: number, r: number, p: number): Promise<Buffer> {
  return new Promise((res, rej) =>
    scryptCb(pw, salt, len, { N, r, p, maxmem: 128 * N * r * 2 }, (err, key) => (err ? rej(err) : res(key))),
  );
}

/** ADMIN_PASSWORD_HASH format: "scrypt:N:r:p:<salt base64url>:<hash base64url>" (no "$": Next expands it in .env). */
export async function checkPassword(pw: string): Promise<boolean> {
  const parts = (process.env.ADMIN_PASSWORD_HASH ?? "").split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every((x) => Number.isInteger(x) && x > 0) || N > 2 ** 20) return false;
  const salt = Buffer.from(parts[4], "base64url");
  const want = Buffer.from(parts[5], "base64url");
  if (salt.length < 16 || want.length < 32) return false;
  const got = await scrypt(pw, salt, want.length, N, r, p);
  return timingSafeEqual(want, got);
}

/** Wrong passwords in the last LOCK_MINUTES. Throws when the log cannot be read, so the caller refuses (fail closed). */
export async function recentFailures(): Promise<{ count: number; unlockAt: Date | null }> {
  const since = new Date(Date.now() - LOCK_MINUTES * 60_000).toISOString();
  const { data, error } = await admin()
    .from("admin_login_attempts")
    .select("at")
    .eq("ok", false)
    .gte("at", since)
    .order("at", { ascending: true })
    .limit(100);
  if (error) throw new Error(`login log unavailable: ${error.message}`);
  const rows = data ?? [];
  if (rows.length < MAX_FAILS) return { count: rows.length, unlockAt: null };
  // Locked until the oldest failure that still keeps the count at MAX_FAILS drops out of the window.
  const pivot = new Date(rows[rows.length - MAX_FAILS].at as string);
  return { count: rows.length, unlockAt: new Date(pivot.getTime() + LOCK_MINUTES * 60_000) };
}

export async function logAttempt(ok: boolean): Promise<void> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim().slice(0, 64) || null;
  const ua = (h.get("user-agent") ?? "").slice(0, 200) || null;
  const { error } = await admin().from("admin_login_attempts").insert({ ok, ip, user_agent: ua });
  if (error) throw new Error(`could not log attempt: ${error.message}`);
}
