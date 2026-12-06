import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
  Secrets for email outreach (set with web/db/gmail_secrets.py, run by the owner; never in code or chat):
    GOOGLE_GMAIL_CLIENT_ID / GOOGLE_GMAIL_CLIENT_SECRET   the Web OAuth client used only for "Connect Gmail"
    GMAIL_TOKEN_KEY     32 random bytes (base64url): encrypts each brand's Google refresh token (AES-256-GCM)
    OUTREACH_SECRET     signs the opt-out links in every email (HMAC-SHA256)
    CRON_SECRET         Vercel sends it to /api/outreach/cron (Authorization: Bearer ...)
  Missing or short secrets fail closed: Gmail cannot be connected and nothing is sent.
  OUTREACH_FAKE_GMAIL=1 (tests, never in production): Gmail is not called; sends get fake ids.
*/

export const GMAIL_STATE_COOKIE = "__Host-kindred_gmail_state";

function tokenKey(): Buffer | null {
  const raw = process.env.GMAIL_TOKEN_KEY ?? "";
  const key = raw ? Buffer.from(raw, "base64url") : Buffer.alloc(0);
  return key.length === 32 ? key : null;
}

function outreachSecret(): string | null {
  const s = process.env.OUTREACH_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

/** Test mode: never on a production build. */
export function fakeGmail(): boolean {
  return process.env.OUTREACH_FAKE_GMAIL === "1" && process.env.NODE_ENV !== "production";
}

export function gmailConfigured(): boolean {
  if (!tokenKey() || !outreachSecret()) return false;
  return fakeGmail() || Boolean(process.env.GOOGLE_GMAIL_CLIENT_ID && process.env.GOOGLE_GMAIL_CLIENT_SECRET);
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function newState(): string {
  return randomBytes(24).toString("base64url");
}

export function sameState(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b && a.length >= 20 && same(a, b));
}

/** "v1.<iv>.<tag>.<ciphertext>" (base64url). */
export function encryptToken(plain: string): string {
  const key = tokenKey();
  if (!key) throw new Error("GMAIL_TOKEN_KEY is not set");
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

function mac(payload: string): string {
  const s = outreachSecret();
  if (!s) throw new Error("OUTREACH_SECRET is not set");
  return createHmac("sha256", s).update(`optout:${payload}`).digest("base64url").slice(0, 32);
}

/** Opt-out token for one email address: base64url(email) + "." + HMAC. It never expires (an old email must still work). */
export function optoutToken(email: string): string {
  const p = Buffer.from(email.toLowerCase()).toString("base64url");
  return `${p}.${mac(p)}`;
}

/** The email address a valid opt-out token stands for, or null. */
export function readOptoutToken(t: string | null | undefined): string | null {
  if (!t || t.length > 600 || !outreachSecret()) return null;
  const [p, sig] = t.split(".");
  if (!p || !sig || !same(sig, mac(p))) return null;
  const email = Buffer.from(p, "base64url").toString("utf8");
  return /^[^\s@]+@[^\s@]+$/.test(email) ? email : null;
}

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". */
export function cronAllowed(header: string | null): boolean {
  const s = process.env.CRON_SECRET ?? "";
  return s.length >= 16 && Boolean(header) && same(header!, `Bearer ${s}`);
}
