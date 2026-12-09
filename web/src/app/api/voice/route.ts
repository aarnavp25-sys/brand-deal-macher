import { handle } from "@/lib/api";
import { UserError } from "@/lib/errors";
import { MAX_BYTES, transcribe } from "@/lib/voice";

export const maxDuration = 30;

/** POST /api/voice  (body: audio/wav, ≤ 60 s): the brand's voice message as text, for the chat box. */
export async function POST(req: Request) {
  return handle(async (brand) => {
    if (!(req.headers.get("content-type") ?? "").startsWith("audio/wav")) throw new UserError("Bad request.");
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > MAX_BYTES) throw new UserError("That was a bit long. Keep it under a minute.", 413);
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new UserError("That was a bit long. Keep it under a minute.", 413);
    return { text: await transcribe(brand.id, buf) };
  });
}
