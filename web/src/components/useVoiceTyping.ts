"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
  Voice typing for the chat box (user, 2026-12-09: "openrouter wala hii daalde"). The browser records the brand
  (MediaRecorder), turns the clip into a small 16 kHz mono WAV, and POST /api/voice gets the words back from Gemini
  through OpenRouter (lib/voice.ts). The text lands in the box; nothing is sent until the brand presses Send.
  Max 60 seconds a clip. Audio is never stored.
*/

const MAX_SECONDS = 60;
const RATE = 16_000;

type State = "idle" | "recording" | "working";
const noop = () => () => {};

function canRecord(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { MediaRecorder?: unknown; AudioContext?: unknown; webkitAudioContext?: unknown };
  return Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function" && w.MediaRecorder && (w.AudioContext || w.webkitAudioContext));
}

/** Milliseconds of the clip loud enough to be speech (same rule as the server's speechMs in lib/voice.ts). */
function speechMs(pcm: Float32Array): number {
  const frame = Math.round(RATE * 0.02);
  let loud = 0;
  for (let f = 0; f + frame <= pcm.length; f += frame) {
    let sum = 0;
    for (let i = 0; i < frame; i++) sum += pcm[f + i] * pcm[f + i];
    if (Math.sqrt(sum / frame) > 400 / 32768) loud++;
  }
  return loud * 20;
}

const NO_SPEECH = "Didn't hear you. Check that the right microphone is on and speak a little closer, then try again.";

/** Any recording the browser made (webm/opus, mp4/aac…) → 16 kHz mono 16-bit WAV, the format Gemini takes. */
async function toWav(blob: Blob): Promise<{ wav: Blob; speech: number }> {
  const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext) as typeof AudioContext;
  const ctx = new AC();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void ctx.close();
  }
  const length = Math.max(1, Math.ceil(decoded.duration * RATE));
  const off = new OfflineAudioContext(1, length, RATE);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); // PCM
  out.setUint16(22, 1, true); // mono
  out.setUint32(24, RATE, true);
  out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return { wav: new Blob([out.buffer], { type: "audio/wav" }), speech: speechMs(pcm) };
}

export function useVoiceTyping(onText: (text: string) => void) {
  const supported = useSyncExternalStore(noop, canRecord, () => false);
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const before = useRef("");
  const textRef = useRef(onText);
  const alive = useRef(true);
  // live level meter: the bars inside this element follow the voice (transforms set directly, no re-render per frame)
  const meterRef = useRef<HTMLSpanElement | null>(null);
  const meter = useRef<{ ctx: AudioContext; raf: number } | null>(null);
  useEffect(() => {
    textRef.current = onText;
  }, [onText]);

  const release = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (meter.current) {
      cancelAnimationFrame(meter.current.raf);
      void meter.current.ctx.close();
      meter.current = null;
    }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (rec.current && rec.current.state !== "inactive") rec.current.stop();
      release();
    };
  }, []);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }, []);

  /** Starts recording. `current` = what is already in the box; the spoken words are added after it. */
  const start = useCallback(async (current: string) => {
    if (state !== "idle") return;
    setError(null);
    before.current = current.trim();
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as DOMException).name;
      setError(
        name === "NotAllowedError"
          ? "The microphone is blocked. Allow it from the icon in the address bar, then try again."
          : name === "NotFoundError"
            ? "No microphone found."
            : "Couldn't start the microphone. Please try again or type.",
      );
      return;
    }
    stream.current = s;
    const chunks: Blob[] = [];
    const r = new MediaRecorder(s);
    rec.current = r;
    const startedAt = Date.now();
    r.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    r.onstop = async () => {
      release();
      rec.current = null;
      if (!alive.current) return;
      if (Date.now() - startedAt < 700 || !chunks.length) {
        setState("idle");
        setError("That was very short. Tap the mic, speak, then tap again to finish.");
        return;
      }
      setState("working");
      try {
        const { wav, speech } = await toWav(new Blob(chunks, { type: r.mimeType || chunks[0].type }));
        // silence never leaves the browser: the AI would invent words for it
        if (speech < 300) throw new Error(NO_SPEECH);
        const res = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav });
        const j = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!alive.current) return;
        if (!res.ok) throw new Error(j.error ?? "Couldn't catch that. Please try again or type.");
        const said = (j.text ?? "").trim();
        if (!said) setError("Didn't hear any words. Try again a little closer to the mic.");
        else textRef.current(before.current ? `${before.current} ${said}` : said);
      } catch (e) {
        if (alive.current) setError((e as Error).message || "Couldn't catch that. Please try again or type.");
      } finally {
        if (alive.current) setState("idle");
      }
    };
    r.start(250);
    setSeconds(0);
    setState("recording");
    // level meter
    try {
      const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext) as typeof AudioContext;
      const ctx = new AC();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Float32Array(an.fftSize);
      const m = { ctx, raf: 0 };
      meter.current = m;
      const tick = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const level = Math.min(1, Math.sqrt(sum / buf.length) * 9);
        const bars = meterRef.current?.children;
        if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.18, level * [0.7, 1, 0.85, 0.6][i % 4])})`;
        m.raf = requestAnimationFrame(tick);
      };
      m.raf = requestAnimationFrame(tick);
    } catch {
      /* no meter: recording still works */
    }
    timer.current = setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(sec);
      if (sec >= MAX_SECONDS && r.state !== "inactive") r.stop();
    }, 250);
  }, [state]);

  return { supported, state, seconds, error, start, stop, meterRef };
}
