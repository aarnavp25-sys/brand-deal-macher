import "server-only";
import { NextResponse } from "next/server";
import { UserError } from "@/lib/errors";
import { type CreatorAccount, getAccount } from "@/lib/creator/accounts";
import { sessionAccountId } from "@/lib/creator/secure";

/** Wraps a creator API handler: 401 without a creator session, clean JSON errors, no internal details leaked. */
export async function handleCreator(fn: (acc: CreatorAccount) => Promise<unknown>): Promise<NextResponse> {
  try {
    const id = await sessionAccountId();
    const acc = id ? await getAccount(id) : null;
    if (!acc) return NextResponse.json({ error: "Please sign in with Instagram again." }, { status: 401 });
    const out = await fn(acc);
    return NextResponse.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}
