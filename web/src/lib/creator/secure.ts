import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/*
  Secrets for the creator side (set with web/db/meta_secrets.py, never in code or chat):
    CREATOR_SESSION_SECRET  signs the creator session cookie (HMAC-SHA256)
    CREATOR_TOKEN_KEY       32 random bytes (base64url) that encrypt each creator's Meta access token (AES-256-GCM)
  Missing or short secrets fail closed: no session is ever valid and no token can be stored.
*/

export const CREATOR_COOKIE = "__Host-kindred_creator";
export const STATE_COOKIE = "__Host-kindred_ig_state";
const SESSION_MS = 30 * 24 * 3600 * 1000;

function sessionSecret(): string | null {
  const s = process.env.CREATOR_SESSION_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

function tokenKey(): Buffer | null {
  const raw = process.env.CREATOR_TOKEN_KEY ?? "";
  const key = raw ? Buffer.from(raw, "base64url") : Buffer.alloc(0);
  return key.length === 32 ? key : null;
}

export function creatorConfigured(): boolean {
  return Boolean(sessionSecret() && tokenKey() && process.env.META_APP_ID && process.env.META_APP_SECRET && process.env.META_LOGIN_CONFIG_ID);
}

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Session token: base64url({a: creator account id, e: expiry ms}) + "." + HMAC. */
export function makeCreatorSession(accountId: string): { token: string; maxAge: number } {
  const secret = sessionSecret();
  if (!secret) throw new Error("CREATOR_SESSION_SECRET is not set");
  const payload = Buffer.from(JSON.stringify({ a: accountId, e: Date.now() + SESSION_MS })).toString("base64url");
  return { token: `${payload}.${mac(payload, secret)}`, maxAge: SESSION_MS / 1000 };
}

export function readCreatorSession(token: string | undefined): string | null {
  const secret = sessionSecret();
  if (!token || !secret) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !same(sig, mac(payload, secret))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { a?: unknown; e?: unknown };
    return typeof p.a === "string" && typeof p.e === "number" && p.e > Date.now() ? p.a : null;
  } catch {
    return null;
  }
}

/** The creator account id of this visitor's session, or null. */
export async function sessionAccountId(): Promise<string | null> {
  return readCreatorSession((await cookies()).get(CREATOR_COOKIE)?.value);
}

/** Random value for the OAuth `state` parameter (CSRF protection of the login round trip). */
export function newState(): string {
  return randomBytes(24).toString("base64url");
}

export function sameState(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b && a.length >= 20 && same(a, b));
}

/** "v1.<iv>.<tag>.<ciphertext>" (base64url). */
export function encryptToken(plain: string): string {
  const key = tokenKey();
  if (!key) throw new Error("CREATOR_TOKEN_KEY is not set");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptToken(enc: string | null | undefined): string | null {
  const key = tokenKey();
  if (!enc || !key) return null;
  const [v, iv, tag, ct] = enc.split(".");
  if (v !== "v1" || !iv || !tag || !ct) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Meta's signed_request (data deletion and deauthorize callbacks): "<sig>.<payload>", both base64url; sig is
 * HMAC-SHA256 of the encoded payload with the app secret. Returns the decoded payload or null.
 */
export function parseSignedRequest(raw: unknown): { user_id?: string; algorithm?: string; issued_at?: number } | null {
  const secret = process.env.META_APP_SECRET ?? "";
  if (typeof raw !== "string" || !secret) return null;
  const [sig, payload] = raw.split(".", 2);
  if (!sig || !payload) return null;
  const want = createHmac("sha256", secret).update(payload).digest("base64url");
  if (!same(sig.replace(/=+$/, ""), want)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    return p && p.algorithm === "HMAC-SHA256" ? p : null;
  } catch {
    return null;
  }
}
