import { jsonBody } from "@/lib/api";
import { UserError } from "@/lib/errors";
import { handleCreator } from "@/lib/creator/api";
import { type Settings, saveSettings } from "@/lib/creator/accounts";

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : undefined);
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 20) : undefined);

/** POST /api/creator/settings: contact, consents, pause and "creator says" preferences of the signed-in creator. */
export async function POST(req: Request) {
  return handleCreator(async (acc) => {
    const b = await jsonBody(req);
    const s: Settings = {
      contact_email: str(b.contact_email),
      contact_whatsapp: str(b.contact_whatsapp),
      offers_opt_in: bool(b.offers_opt_in),
      open_to_barter: bool(b.open_to_barter),
      show_audience: bool(b.show_audience),
      paused: bool(b.paused),
      content: list(b.content),
      languages: list(b.languages),
    };
    try {
      await saveSettings(acc.id, s);
    } catch (e) {
      throw new UserError((e as Error).message);
    }
    return { ok: true };
  });
}
