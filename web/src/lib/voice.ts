import "server-only";
import { admin } from "@/lib/supabase/admin";
import { UserError } from "@/lib/errors";
import { budgetReached, llmEnabled } from "@/lib/llm";

/*
  Voice typing for the chat (user, 2026-12-09: "openrouter wala hii daalde"): the browser records the brand, turns it
  into a small 16 kHz mono WAV, and this sends it to Gemini through OpenRouter to get the words back as text. The text
  goes into the chat box; nothing is sent until the brand presses Send. Hindi comes back in Roman script (Hinglish),
  which the chat already understands.

  Tested 2026-12-09 on two 7-second samples: exact English, exact Hindi as Hinglish; ~2 s; ~$0.00016 a clip (a full
  minute ≈ $0.0015). Guards: LLM_ENABLED and the site's total AI cap (lib/llm.ts), 60 s / 2.5 MB per clip, 60 clips per
  brand per day, every call logged in llm_calls as kind "voice". Audio is never stored.
*/

export const VOICE_MODEL = "google/gemini-3.1-flash-lite";
export const MAX_BYTES = 2_500_000; // 60 s of 16 kHz mono 16-bit WAV is ~1.92 MB
const PER_DAY = 60;

const PROMPT =
  "Transcribe this voice message exactly, word for word. The speaker is an Indian brand owner describing their brand or " +
  "answering a question, and may mix Hindi and English (Hinglish). Write English words in English and Hindi words in " +
  "Roman script (Hinglish, e.g. 'humein Hindi bolne wali creators chahiye'), never Devanagari. Write numbers as digits " +
  "(20K, 50,000). Output only the transcript, with no notes or quotes. If there is no speech, output nothing.";

async function log(userId: string, ok: boolean, cost: number, tin?: number, tout?: number) {
  await admin().from("llm_calls").insert({ kind: "voice", ok, cost, tokens_in: tin ?? null, tokens_out: tout ?? null, user_id: userId });
}

/** A WAV file starts with "RIFF....WAVE". */
function isWav(b: Buffer): boolean {
  return b.length > 44 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WAVE";
}

export async function transcribe(userId: string, audio: Buffer): Promise<string> {
  if (!isWav(audio)) throw new UserError("That recording didn't come through. Please try again.");
  if (audio.length > MAX_BYTES) throw new UserError("That was a bit long. Keep it under a minute.", 413);
  if (!llmEnabled() || (await budgetReached())) throw new UserError("Voice typing is off right now. Please type instead.", 503);

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin().from("llm_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", "voice").gte("created_at", since);
  if ((count ?? 0) >= PER_DAY) throw new UserError("That's a lot of voice today. Please type for now.", 429);

  const body = {
    model: VOICE_MODEL,
    max_tokens: 600,
    usage: { include: true },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "input_audio", input_audio: { data: audio.toString("base64"), format: "wav" } },
        ],
      },
    ],
  };
  let lastErr = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25_000),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        lastErr = `HTTP ${r.status}: ${JSON.stringify(j).slice(0, 200)}`;
        if (r.status < 500 && r.status !== 429) break;
        continue;
      }
      const u = j.usage ?? {};
      const text = String(j.choices?.[0]?.message?.content ?? "")
        .replace(/^["'“”\s]+|["'“”\s]+$/g, "")
        .replace(/\s+/g, " ")
        .slice(0, 1500);
      await log(userId, true, Number(u.cost ?? 0), u.prompt_tokens, u.completion_tokens);
      return text;
    } catch (e) {
      lastErr = (e as Error).message;
    }
  }
  await log(userId, false, 0);
  console.error(`voice transcription failed: ${lastErr}`);
  throw new UserError("Couldn't catch that. Please try again or type.", 502);
}
