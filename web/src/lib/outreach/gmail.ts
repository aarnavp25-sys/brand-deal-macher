import "server-only";
import { randomUUID } from "node:crypto";
import { fakeGmail } from "@/lib/outreach/secure";

/*
  Google OAuth ("Connect Gmail") and sending through the Gmail API, from the brand's own mailbox.
  Scope: gmail.send only (send, never read). Google calls gmail.send "sensitive": an unverified app shows a warning
  screen and works for up to 100 users; reading replies would need a "restricted" scope with a paid audit, so Kindred
  never reads the inbox (the brand presses "Replied" instead).
*/

export const SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

export type GmailErrorKind = "auth" | "limit" | "recipient" | "other";
export class GmailError extends Error {
  constructor(public kind: GmailErrorKind, message: string) {
    super(message);
  }
}

export function redirectUri(origin: string): string {
  return `${origin}/api/outreach/google/callback`;
}

/** Google's consent screen. prompt=consent so Google always returns a refresh token. */
export function authUrl(origin: string, state: string, loginHint?: string): string {
  if (fakeGmail()) return `${origin}/api/outreach/google/callback?code=fake&state=${encodeURIComponent(state)}`;
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_GMAIL_CLIENT_ID!,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: `openid email ${SEND_SCOPE}`,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state,
  });
  if (loginHint) q.set("login_hint", loginHint);
  return `${AUTH_URL}?${q}`;
}

async function tokenCall(body: Record<string, string>): Promise<Record<string, unknown>> {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) {
    const err = String(j.error ?? r.status);
    throw new GmailError(err === "invalid_grant" ? "auth" : "other", `token: ${err}`);
  }
  return j;
}

/** Exchanges the code from Google's redirect. Returns the refresh token and the Gmail address it belongs to. */
export async function exchangeCode(code: string, origin: string): Promise<{ refresh: string; email: string; scopes: string[] }> {
  if (fakeGmail()) return { refresh: "fake-refresh-token", email: process.env.OUTREACH_FAKE_EMAIL || "brand@kindred-test.example.com", scopes: [SEND_SCOPE] };
  const j = await tokenCall({
    code,
    client_id: process.env.GOOGLE_GMAIL_CLIENT_ID!,
    client_secret: process.env.GOOGLE_GMAIL_CLIENT_SECRET!,
    redirect_uri: redirectUri(origin),
    grant_type: "authorization_code",
  });
  const refresh = String(j.refresh_token ?? "");
  // The id_token comes straight from Google's token endpoint over TLS, so its payload can be read without a signature
  // check (Google's OpenID guide says the same for tokens received this way).
  const payload = String(j.id_token ?? "").split(".")[1] ?? "";
  let email = "";
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { email?: string; email_verified?: boolean };
    if (p.email && p.email_verified !== false) email = p.email.toLowerCase();
  } catch {}
  const scopes = String(j.scope ?? "").split(/\s+/).filter(Boolean);
  if (!refresh || !email) throw new GmailError("other", "Google returned no refresh token or email");
  return { refresh, email, scopes };
}

/** A fresh access token (1 hour) from the stored refresh token. */
export async function accessToken(refresh: string): Promise<string> {
  if (fakeGmail()) return "fake-access-token";
  const j = await tokenCall({
    refresh_token: refresh,
    client_id: process.env.GOOGLE_GMAIL_CLIENT_ID!,
    client_secret: process.env.GOOGLE_GMAIL_CLIENT_SECRET!,
    grant_type: "refresh_token",
  });
  const t = String(j.access_token ?? "");
  if (!t) throw new GmailError("auth", "no access token");
  return t;
}

export async function revoke(refresh: string): Promise<void> {
  if (fakeGmail()) return;
  await fetch(`${REVOKE_URL}?token=${encodeURIComponent(refresh)}`, { method: "POST", signal: AbortSignal.timeout(10_000) }).catch(() => {});
}

/* ---------------- MIME ---------------- */

const EMAIL_OK = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
export function validEmail(e: string | null | undefined): e is string {
  return typeof e === "string" && e.length <= 200 && EMAIL_OK.test(e);
}

/** RFC 2047 encoded word for non-ASCII header text (names, subjects). */
function word(s: string): string {
  const clean = s.replace(/[\r\n]+/g, " ").trim();
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${Buffer.from(clean).toString("base64")}?=`;
}

function quotedName(s: string): string {
  const w = word(s);
  return w.startsWith("=?") ? w : `"${w.replace(/["\\]/g, "")}"`;
}

export type Mail = {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  unsubscribeUrl: string;
  /** our Message-ID of the first mail, for a follow-up in the same thread */
  inReplyTo?: string;
  threadId?: string;
};

export function buildMime(m: Mail, host: string): { raw: string; messageId: string } {
  if (!validEmail(m.to) || !validEmail(m.fromEmail)) throw new GmailError("recipient", "bad address");
  const messageId = `<${randomUUID()}@${host.replace(/[^A-Za-z0-9.-]/g, "") || "kindred"}>`;
  const body = Buffer.from(m.text.replace(/\r?\n/g, "\r\n"), "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");
  const headers = [
    `From: ${quotedName(m.fromName)} <${m.fromEmail}>`,
    `To: <${m.to}>`,
    `Subject: ${word(m.subject)}`,
    `Message-ID: ${messageId}`,
    ...(m.inReplyTo ? [`In-Reply-To: ${m.inReplyTo}`, `References: ${m.inReplyTo}`] : []),
    `List-Unsubscribe: <${m.unsubscribeUrl}>`,
    "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
  ];
  const mime = `${headers.join("\r\n")}\r\n\r\n${body}`;
  return { raw: Buffer.from(mime, "utf8").toString("base64url"), messageId };
}

/** Sends one email from the brand's Gmail. */
export async function send(access: string, m: Mail, host: string): Promise<{ id: string; threadId: string; messageId: string }> {
  const { raw, messageId } = buildMime(m, host);
  if (fakeGmail()) {
    if (m.to.endsWith("@fail.kindred-test.example.com")) throw new GmailError("recipient", "fake bounce");
    const id = `fake-${randomUUID().slice(0, 8)}`;
    return { id, threadId: m.threadId ?? id, messageId };
  }
  const r = await fetch(SEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify(m.threadId ? { raw, threadId: m.threadId } : { raw }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const j = (await r.json().catch(() => ({}))) as { id?: string; threadId?: string; error?: { message?: string; errors?: { reason?: string }[] } };
  if (r.ok && j.id) return { id: j.id, threadId: j.threadId ?? j.id, messageId };
  const reason = j.error?.errors?.[0]?.reason ?? "";
  const msg = `${r.status} ${reason} ${j.error?.message ?? ""}`.trim();
  if (r.status === 401) throw new GmailError("auth", msg);
  if (r.status === 429 || /rateLimit|dailyLimit|quota/i.test(reason)) throw new GmailError("limit", msg);
  if (r.status === 403 && /insufficient|scope|permission/i.test(msg)) throw new GmailError("auth", msg);
  if (r.status === 400 && /recipient|address|invalid to/i.test(msg)) throw new GmailError("recipient", msg);
  throw new GmailError("other", msg);
}
