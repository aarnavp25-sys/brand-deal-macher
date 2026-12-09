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
  minute ≈ $0.0015). Silent or near-silent clips are refused before the AI (speechMs), because the model invents words
  for silence. Guards: LLM_ENABLED and the site's total AI cap (lib/llm.ts), 60 s / 2.5 MB per clip, 60 clips per
  brand per day, every call logged in llm_calls as kind "voice". Audio is never stored.
*/

export const VOICE_MODEL = "google/gemini-3.1-flash-lite";
export const MAX_BYTES = 2_500_000; // 60 s of 16 kHz mono 16-bit WAV is ~1.92 MB
const PER_DAY = 60;

// No examples in the instructions: on a silent clip the model used to "transcribe" the examples themselves (seen
// 2026-12-09: silence came back as "humein 50,000 to 20,000 ke beech mein creators chahiye"). Silence is also caught
// before any AI call (speechMs below), because even these instructions turned 5 s of pure silence into "Hello, kaise ho?".
const SYSTEM =
  "You turn a short voice message into text. Write down only the words that are actually spoken in the audio, in the " +
  "order they are spoken. The speaker may use English, Hindi, or a mix of both. Write English words in English. Write " +
  "Hindi words in the Latin alphabet as people type Hindi in chats (never in Devanagari). Write numbers as digits. Do " +
  "not add, guess, complete or invent any words. Output only the spoken words, without quotes or notes. If the audio " +
  "has no clearly spoken words (silence, noise, music, mumbling), output exactly NO_SPEECH.";

/** Milliseconds of the clip that are loud enough to be speech (20 ms frames, 16-bit PCM WAV). Silence and room hiss
 *  give ~0; normal speech gives most of its length. */
export function speechMs(wav: Buffer): number {
  const dataAt = wav.indexOf("data", 12, "ascii");
  if (dataAt < 0) return 0;
  const rate = wav.readUInt32LE(24) || 16_000;
  const start = dataAt + 8;
  const n = Math.floor((wav.length - start) / 2);
  const frame = Math.max(1, Math.round(rate * 0.02));
  let loud = 0;
  for (let f = 0; f + frame <= n; f += frame) {
    let sum = 0;
    for (let i = 0; i < frame; i++) {
      const v = wav.readInt16LE(start + (f + i) * 2);
      sum += v * v;
    }
    if (Math.sqrt(sum / frame) > 400) loud++;
  }
  return loud * 20;
}

const NO_SPEECH = "Didn't hear you. Check that the right microphone is on and speak a little closer, then try again.";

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
  if (speechMs(audio) < 300) throw new UserError(NO_SPEECH, 422); // silence never reaches the AI (no cost)
  if (!llmEnabled() || (await budgetReached())) throw new UserError("Voice typing is off right now. Please type instead.", 503);

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin().from("llm_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", "voice").gte("created_at", since);
  if ((count ?? 0) >= PER_DAY) throw new UserError("That's a lot of voice today. Please type for now.", 429);

  const body = {
    model: VOICE_MODEL,
    max_tokens: 600,
    temperature: 0,
    usage: { include: true },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: [{ type: "input_audio", input_audio: { data: audio.toString("base64"), format: "wav" } }] },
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
      if (!text || /^no[_ ]?speech\.?$/i.test(text)) throw new UserError(NO_SPEECH, 422);
      return text;
    } catch (e) {
      if (e instanceof UserError) throw e;
      lastErr = (e as Error).message;
    }
  }
  await log(userId, false, 0);
  console.error(`voice transcription failed: ${lastErr}`);
  throw new UserError("Couldn't catch that. Please try again or type.", 502);
}
