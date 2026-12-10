"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CREATOR_GENDERS, type Draft, KINDRED_DECIDES, LANGUAGES, type Step, followersLabel, kFormat, nextStep } from "@/lib/brief";
import { FOLLOWERS_MAX, FOLLOWERS_MIN, FOLLOWERS_STEP, type Facet, countMatches } from "@/lib/filters";
import type { ChatView, ViewMsg } from "@/lib/chat-view";
import type { AgentCard } from "@/lib/agent/cards";
import { useVoiceTyping } from "@/components/useVoiceTyping";
import { FIRST_ANSWER_KEY } from "@/components/DashboardAsk";

/*
  The "Find creators" chat. It should feel like texting, not filling a form (user, 2026-11-26):
  Kindred's lines arrive one by one after a short typing pause, the brand's own message shows at once,
  every question can be answered by tapping or by typing, and problems come back as a Kindred line, not a red error.
*/

/** `agent` set = the chat agent is on (lib/agent): the message box talks to the agent, the button questions stay as
 *  quick replies, and replies can carry creator cards (data from the server, never from the model's text). */
type Props = { initial: ChatView; facets: Facet[]; agent?: { cards: Record<string, AgentCard> } };
type Send = (value: unknown, label: string) => void;

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Chat({ initial, facets, agent }: Props) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  // A brand-new chat plays Kindred's opening lines; a reopened chat shows its history at once.
  // A new chat's opening lines type themselves out one by one (user, 2026-12-11: "ek saath nahi aane chahiye"), but
  // with short pauses (~1.5 s for all three; it was ~3 s). Lines after an answer keep the longer typing pause.
  const [shown, setShown] = useState(initial.messages.some((m) => m.role === "user") ? initial.messages.length : 0);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // After "Change" on a typed answer, the box opens with the old text so the brand can edit it, not retype it.
  // (also: words typed in the dashboard's "What are we selling today?" box land in the first answer box, editable)
  const [prefill, setPrefill] = useState<{ step: string; text: string } | null>(() => {
    if (typeof window === "undefined" || nextStep(initial.brief)?.id !== "about") return null;
    try {
      const t = sessionStorage.getItem(FIRST_ANSWER_KEY);
      return t ? { step: "about", text: t } : null;
    } catch {
      return null;
    }
  });
  const bottom = useRef<HTMLDivElement>(null);
  // The last answer runs the search: a "finding your creators" card shows meanwhile (user, 2026-12-07). The photo
  // tunnel / wormhole (components/PhotoTunnel.tsx) is parked for later and not shown.
  const [finding, setFinding] = useState(false);
  const [cards, setCards] = useState<Record<string, AgentCard>>(agent?.cards ?? {});
  // Words typed in the dashboard's "What are we selling today?" box are read once (prefill below) and then removed.
  useEffect(() => {
    try {
      sessionStorage.removeItem(FIRST_ANSWER_KEY);
    } catch {}
  }, []);
  const [thinking, setThinking] = useState(false);

  const revealing = shown < view.messages.length;
  const step = view.status === "chatting" && !revealing ? nextStep(view.brief) : null;
  const lastAssistant = [...view.messages].reverse().find((m) => m.role === "assistant");
  const suggest = step?.id === "categories" ? lastAssistant?.suggest : undefined;
  const suggests = step?.id === "categories" ? (lastAssistant?.suggests ?? (suggest ? [suggest] : [])) : [];
  const visible = view.messages.slice(0, shown);
  const typing = busy || revealing || (view.status === "done" && !revealing);

  // Reveal Kindred's new lines one at a time, with a typing pause that grows a little with the line's length.
  useEffect(() => {
    if (!revealing) return;
    const next = view.messages[shown];
    const opening = !view.messages.some((m) => m.role === "user");
    const delay = next.role === "user" || reduceMotion() ? 0
      : opening ? Math.min(300 + next.text.length * 4, 650)
      : Math.min(500 + next.text.length * 11, 1400);
    const t = setTimeout(() => setShown((n) => n + 1), delay);
    return () => clearTimeout(t);
  }, [revealing, shown, view.messages]);

  useEffect(() => {
    if (view.status === "done" && !revealing) {
      const t = setTimeout(() => router.push(`/results/${view.id}`), reduceMotion() ? 0 : 700);
      return () => clearTimeout(t);
    }
  }, [view.status, view.id, revealing, router]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "end" });
  }, [shown, pending, note, step?.id, thinking]);

  // A free message to the chat agent (POST /api/searches/:id/agent). The reply may carry creator cards and a link.
  const ask = async (text: string) => {
    if (busy || revealing) return;
    setBusy(true);
    setThinking(true);
    setNote(null);
    setPending(text);
    try {
      const r = await fetch(`/api/searches/${view.id}/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace(`/login?next=/find/${view.id}`);
      if (!r.ok) throw new Error(j.error ?? "Hmm, that didn't go through. Try again?");
      const before = view.messages.length;
      setCards((c) => ({ ...c, ...(j.cards ?? {}) }));
      // the search ran: the results page opens right away, like the button chat (user, 2026-12-09: "direct ...
      // creators khul jaane chahiye", no chat box under the results)
      if ((j.chat as ChatView).status === "done") setFinding(true);
      setView(j.chat as ChatView);
      setShown(before + 1);
      setPrefill(null);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setPending(null);
      setThinking(false);
      setBusy(false);
    }
  };

  const send: Send = async (value, label) => {
    if (!step || busy) return;
    setBusy(true);
    setNote(null);
    setPending(label);
    const last = step.id === "creator";
    if (last) setFinding(true);
    try {
      const r = await fetch(`/api/searches/${view.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: step.id, value }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace(`/login?next=/find/${view.id}`);
      if (!r.ok) throw new Error(j.error ?? "Hmm, that didn't go through. Try again?");
      const before = view.messages.length;
      setView(j as ChatView);
      setShown(before + 1); // the brand's own message shows at once; Kindred's lines follow one by one
      setPrefill(null);
      // the card stays until the results open; any other outcome closes it
      if (last && (j as ChatView).status !== "done") setFinding(false);
    } catch (e) {
      setFinding(false);
      setNote((e as Error).message);
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  // "Change" on one of the brand's answers: the chat goes back to that question (lib/searches.ts rewind).
  const change = async (i: number) => {
    if (busy || revealing) return;
    const m = view.messages[i];
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch(`/api/searches/${view.id}/rewind`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ at: i }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace(`/login?next=/find/${view.id}`);
      if (!r.ok) throw new Error(j.error ?? "Hmm, that didn't go through. Try again?");
      setView(j as ChatView);
      setShown((j as ChatView).messages.length);
      setPrefill(m.step ? { step: m.step, text: m.text } : null);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const canChange = view.status === "chatting" && !busy && !revealing;

  return (
    <div className="mx-auto max-w-[720px] pt-4">
      <ol className="grid gap-2" aria-live="polite">
        {visible.map((m, i) => {
          const firstOfGroup = i === 0 || visible[i - 1].role !== m.role;
          return m.role === "assistant" ? (
            m.agent ? (
              <AgentReply key={i} m={m} cards={cards} gap={firstOfGroup && i > 0} />
            ) : (
              <Kindred key={i} text={m.text} gap={firstOfGroup && i > 0} quote={i > 0 && /understood( now)?:$/.test(visible[i - 1].text)} />
            )
          ) : (
            <Me key={i} text={m.text} gap={firstOfGroup} onChange={canChange && m.editable ? () => change(i) : undefined} />
          );
        })}
        {pending && <Me text={pending} gap />}
        {note && <Kindred text={note} gap />}
        {thinking && !note ? (
          <AgentThinking />
        ) : finding && !note ? (
          <FindingCreators done={view.status === "done"} />
        ) : typing && !note && (
          <li className="mt-3 flex items-center gap-2.5" aria-label="Kindred is typing">
            <span className="typing flex gap-1 py-3">
              <span className="size-1.5 rounded-full bg-muted" />
              <span className="size-1.5 rounded-full bg-muted" />
              <span className="size-1.5 rounded-full bg-muted" />
            </span>
          </li>
        )}
      </ol>

      {agent ? (
        !busy &&
        !revealing &&
        view.status !== "done" && (
          <div className="rise mt-6 grid gap-4">
            {step && step.kind !== "text" && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Quick reply</p>
                <Answer
                  key={`${step.id}-${view.messages.length}`}
                  step={step}
                  draft={view.brief}
                  facets={facets}
                  suggest={suggest}
                  suggests={suggests}
                  onSend={send}
                  noType
                />
              </div>
            )}
            <Composer
              key={`agent-${view.messages.length}`}
              step={AGENT_STEP}
              big={!view.brief.about}
              initial={prefill?.text}
              placeholder={
                !view.brief.about
                  ? "Tell Kindred about your brand and the creators you want, e.g. “We make cotton kurtas for women. Hindi-speaking female creators, 20K–50K.”"
                  : "Or just tell Kindred, e.g. “female creators, Hindi or English”"
              }
              onSend={ask}
            />
          </div>
        )
      ) : (
        step &&
        !busy && (
          <div className="rise mt-6">
            <Answer
              key={`${step.id}-${view.messages.length}`}
              step={step}
              draft={view.brief}
              facets={facets}
              suggest={suggest}
              suggests={suggests}
              prefill={prefill?.step === step.id ? prefill.text : undefined}
              onSend={send}
            />
          </div>
        )
      )}
      <div ref={bottom} className="h-4" />
    </div>
  );
}

/** What Kindred really does while the last answer runs (lib/searches.ts answer → rank.ts); shown one after another. */
const FINDING_STEPS = [
  "Reading what you sell",
  "Checking every creator’s latest reels",
  "Matching their audience to your buyers",
  "Ranking them by Kindred Score",
];

/** The search is running: an Espresso card with a sweeping Persimmon bar and the step Kindred is on (user,
 *  2026-12-07: "basic sa animation ... 'finding best creator' dikh jaaye"). When the results are in it says so and
 *  the bar fills, then the chat opens the results page. */
function FindingCreators({ done }: { done: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setI((n) => Math.min(n + 1, FINDING_STEPS.length - 1)), 1700);
    return () => clearInterval(t);
  }, [done]);
  const line = done ? "Found them. Opening your creators…" : FINDING_STEPS[i];
  return (
    <li className="rise mt-4" role="status" aria-live="polite">
      <div className="max-w-md rounded-2xl rounded-bl-md bg-espresso px-5 py-4 text-espresso-ink">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          <span className={`size-1.5 rounded-full bg-accent ${done ? "" : "finding-pulse"}`} aria-hidden />
          Kindred
        </p>
        <p className="display mt-2 text-xl font-bold leading-snug">Finding your best creators</p>
        <p key={line} className="finding-line mt-1 text-sm opacity-80">
          {line}
        </p>
        <div className={`finding-bar mt-4 ${done ? "is-done" : ""}`} aria-hidden>
          <i />
        </div>
      </div>
    </li>
  );
}

/** The message box step used in agent mode (not a brief question). */
const AGENT_STEP = { id: "about", kind: "text", question: "", max: 1500 } as Step;

/** While the agent works: what it may be doing, honestly (a search with the AI review takes 10–16 s). */
function AgentThinking() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(t);
  }, []);
  return (
    <li className="rise mt-3 flex items-center gap-2.5" role="status" aria-live="polite">
      <span className="typing flex items-center gap-1 rounded-2xl rounded-bl-md bg-surface px-4 py-3" style={{ border: "1px solid var(--line)" }}>
        <span className="size-1.5 rounded-full bg-muted" />
        <span className="size-1.5 rounded-full bg-muted" />
        <span className="size-1.5 rounded-full bg-muted" />
        <span className="ml-2 text-sm text-muted">{slow ? "Checking creators, this can take a few seconds…" : "Thinking…"}</span>
      </span>
    </li>
  );
}

/** An agent reply: its text, then cards for the creators it named (data from the server) and its link. */
function AgentReply({ m, cards, gap }: { m: ViewMsg; cards: Record<string, AgentCard>; gap: boolean }) {
  const list = (m.agent?.cards ?? []).map((h) => cards[h.toLowerCase()]).filter(Boolean);
  const link = m.agent?.link;
  return (
    <li className={`rise grid max-w-[92%] gap-3 ${gap ? "mt-6" : ""}`}>
      <p className="whitespace-pre-wrap text-[18px] leading-relaxed">
        <span className="sr-only">Kindred: </span>
        {m.text}
      </p>
      {list.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Creators in this reply">
          {list.map((c) => (
            <a
              key={c.username}
              href={`https://www.instagram.com/${c.username}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="grid w-44 shrink-0 gap-1 rounded-2xl border border-line bg-surface p-3 hover:border-accent"
            >
              <span className="flex items-center gap-2">
                {c.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.photo} alt="" className="size-9 rounded-full object-cover" />
                ) : (
                  <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-sm font-bold">{c.username[0]?.toUpperCase()}</span>
                )}
                <span className="min-w-0 truncate text-sm font-semibold">@{c.username}</span>
              </span>
              <span className="flex items-baseline justify-between text-xs text-muted">
                <span>
                  {c.followers != null ? kFormat(c.followers) : "-"} · {(c.category ?? "").split(" & ")[0]}
                </span>
                {c.score != null && <span className="num-apple rounded-full bg-espresso px-2 py-0.5 font-semibold text-espresso-ink">{c.score}</span>}
              </span>
            </a>
          ))}
        </div>
      )}
      {link && (
        <a href={link} className="btn btn-primary h-10 justify-self-start px-4 text-sm">
          {link.includes("/contact") ? "Open the contact page" : "Open all creators"}
        </a>
      )}
    </li>
  );
}

/** Kindred speaks without a bubble (redesign 2026-12-09); what it understood about the brand sits in a quote block. */
function Kindred({ text, gap, quote = false }: { text: string; gap: boolean; quote?: boolean }) {
  return (
    <li className={`rise max-w-[92%] ${gap ? "mt-6" : ""}`}>
      <p
        className={
          quote
            ? "rounded-r-2xl border-l-[3px] border-accent bg-surface px-5 py-4 text-[17px] leading-relaxed"
            : "text-[18px] leading-relaxed text-ink"
        }
      >
        <span className="sr-only">Kindred: </span>
        {text}
      </p>
    </li>
  );
}

function Me({ text, gap, onChange }: { text: string; gap: boolean; onChange?: () => void }) {
  return (
    <li className={`rise grid max-w-[80%] justify-self-end ${gap ? "mt-6" : ""}`}>
      <p className="whitespace-pre-wrap rounded-[22px] rounded-br-md bg-espresso px-[18px] py-3.5 text-[17px] leading-relaxed text-espresso-ink">
        <span className="sr-only">You: </span>
        {text}
      </p>
      {onChange && (
        <button
          type="button"
          onClick={onChange}
          className="justify-self-end px-1 pt-1 text-xs font-semibold text-muted hover:text-accent-text focus-visible:text-accent-text"
          aria-label={`Change your answer: ${text.slice(0, 60)}`}
        >
          Change
        </button>
      )}
    </li>
  );
}

/* ---------------- replying ---------------- */

type AnswerProps = { step: Step; draft: Draft; facets: Facet[]; suggest?: string; suggests?: string[]; prefill?: string; onSend: Send; noType?: boolean };

function Answer(props: AnswerProps) {
  if (props.step.kind === "text")
    return <Composer step={props.step} initial={props.prefill} onSend={(t) => props.onSend(t, t)} big={props.step.id === "about" || props.step.id === "more"} />;
  if (props.step.kind === "choice") return <ChoiceAnswer {...props} />;
  if (props.step.kind === "single") return <BuyerAnswer {...props} />;
  if (props.step.kind === "multi") return <CategoryAnswer {...props} />;
  if (props.step.kind === "range") return <RangeAnswer {...props} />;
  return <CreatorAnswer {...props} />;
}

/** The message box. On choice questions it is the "or just type it" option. */
function Composer({
  step,
  onSend,
  big = false,
  placeholder,
  initial = "",
}: {
  step: Step;
  onSend: (t: string) => void;
  big?: boolean;
  placeholder?: string;
  initial?: string;
}) {
  const [text, setText] = useState(initial);
  const max = step.max ?? 300;
  // voice typing (Gemini through OpenRouter, lib/voice.ts): the words land in the box, the brand still presses Send
  const { supported: canSpeak, state: voiceState, seconds, error: voiceError, start: startVoice, stop: stopVoice, meterRef } = useVoiceTyping((t) =>
    setText(t.slice(0, max)),
  );
  const listening = voiceState === "recording";
  const working = voiceState === "working";
  const submit = () => {
    if (listening || working) return;
    const t = text.trim();
    if (t.length >= 2) onSend(t);
  };
  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded-[26px] border-[1.5px] border-line bg-surface p-2.5 pl-5 shadow-[0_18px_40px_-28px_rgb(58_41_32/0.5)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor={`msg-${step.id}`} className="sr-only">
        Your reply
      </label>
      <textarea
        id={`msg-${step.id}`}
        autoFocus={step.kind === "text"}
        rows={big ? 3 : 1}
        maxLength={max}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={
          listening ? "Listening\u2026 tap \u25A0 when you're done" : working ? "Writing down what you said\u2026" : (placeholder ?? step.placeholder ?? "Type a message")
        }
        className="composer-input max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-base text-ink placeholder:text-muted"
      />
      {canSpeak && (
        <div className="flex shrink-0 items-center gap-2">
          {listening && (
            <>
              <span ref={meterRef} className="mic-level" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="num-apple text-sm font-semibold text-accent-text" aria-live="polite">
                0:{String(seconds).padStart(2, "0")}
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => (listening ? stopVoice() : startVoice(text))}
            disabled={working}
            className={`mic-btn grid size-10 place-items-center rounded-full disabled:cursor-wait ${listening ? "is-on bg-accent text-accent-ink" : "bg-surface-2 text-ink hover:bg-line"}`}
            aria-pressed={listening}
            aria-label={listening ? "Stop and write down what I said" : working ? "Writing down what you said" : "Speak instead of typing"}
            title={listening ? "Done" : "Speak (Hindi, English or both)"}
          >
            {working ? (
              <span className="mic-spin size-4 rounded-full border-2 border-current border-t-transparent" aria-hidden />
            ) : listening ? (
              <span className="size-3 rounded-[3px] bg-current" aria-hidden />
            ) : (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            )}
          </button>
        </div>
      )}
      <button
        type="submit"
        disabled={text.trim().length < 2 || listening || working}
        className="btn btn-primary size-11 shrink-0 p-0 text-lg font-extrabold"
        aria-label="Send"
        title="Send"
      >
        →
      </button>
      {voiceError && (
        <p role="alert" className="w-full basis-full px-1 pb-1 text-sm text-accent-text">
          {voiceError}
        </p>
      )}
    </form>
  );
}

function Fit({ n }: { n: number }) {
  return (
    <p className="mt-3 text-sm text-muted" aria-live="polite">
      {n === 0 ? (
        <span className="text-accent-text">Nobody fits this combo yet. Try loosening something.</span>
      ) : (
        <>
          <span className="font-semibold text-ink">{n} creators</span> fit so far
        </>
      )}
    </p>
  );
}

/** Two plain options: "Is this what you mean?" (Yes / No) and "a particular product or your brand in general?". */
function ChoiceAnswer({ step, onSend }: AnswerProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={step.question}>
      {step.options!.map((o, i) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onSend(o.value, o.label)}
          className={i === 0 ? "btn btn-primary h-11 px-5 text-sm" : "btn btn-ghost h-11 px-5 text-sm"}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Follower range with two handles, like a shop filter (user, 2026-11-27: "dono side se ... scroll karke kam-jyada").
 * Two native range inputs on one track, so both handles work with mouse, touch and arrow keys. The live count uses
 * the same filter as the results.
 */
function RangeAnswer({ step, draft, facets, onSend, noType }: AnswerProps) {
  const [min, setMin] = useState(draft.followers_min ?? FOLLOWERS_MIN);
  const [max, setMax] = useState(draft.followers_max ?? FOLLOWERS_MAX);
  const n = useMemo(() => countMatches(facets, { ...draft, followers_min: min, followers_max: max }), [facets, draft, min, max]);
  const pct = (v: number) => ((v - FOLLOWERS_MIN) / (FOLLOWERS_MAX - FOLLOWERS_MIN)) * 100;
  return (
    <div className="grid gap-3">
      <div className="rounded-[22px] border border-line bg-surface p-5 shadow-[var(--shadow)]">
        <div className="flex items-baseline justify-between gap-3">
          <p className="display text-2xl font-extrabold tabular-nums" aria-live="polite">
            {kFormat(min)} – {kFormat(max)}
          </p>
          <p className="text-sm text-muted">{followersLabel(min, max)}</p>
        </div>
        <div className="range2 relative mt-5 h-8" role="group" aria-label={step.question}>
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-surface-2" />
          <div
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-accent"
            style={{ left: `${pct(min)}%`, width: `${pct(max) - pct(min)}%` }}
          />
          <input
            type="range"
            aria-label="Minimum followers"
            aria-valuetext={`${kFormat(min)} followers`}
            min={FOLLOWERS_MIN}
            max={FOLLOWERS_MAX}
            step={FOLLOWERS_STEP}
            value={min}
            onChange={(e) => setMin(Math.min(Number(e.target.value), max - FOLLOWERS_STEP))}
            style={{ zIndex: min > FOLLOWERS_MAX - 2 * FOLLOWERS_STEP ? 4 : 3 }}
          />
          <input
            type="range"
            aria-label="Maximum followers"
            aria-valuetext={`${kFormat(max)} followers`}
            min={FOLLOWERS_MIN}
            max={FOLLOWERS_MAX}
            step={FOLLOWERS_STEP}
            value={max}
            onChange={(e) => setMax(Math.max(Number(e.target.value), min + FOLLOWERS_STEP))}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>10K</span>
          <span>100K</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <Fit n={n} />
          <button
            type="button"
            disabled={n === 0}
            onClick={() => onSend({ min, max }, followersLabel(min, max))}
            className="btn btn-primary h-11 px-6 text-sm"
          >
            Continue
          </button>
        </div>
      </div>
      {!noType && <Composer step={step} placeholder="Or type it, like “20k to 50k”" onSend={(t) => onSend({ text: t }, t)} />}
    </div>
  );
}

function BuyerAnswer({ step, draft, facets, onSend, noType }: AnswerProps) {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={step.question}>
        {step.options!.map((o) => {
          const n = countMatches(facets, { ...draft, [step.id]: o.value });
          return (
            <button key={o.value} type="button" disabled={n === 0} onClick={() => onSend(o.value, o.label)} className="chip disabled:opacity-40">
              {o.label}
              <span className="ml-1.5 opacity-60">{n}</span>
            </button>
          );
        })}
      </div>
      {!noType && <Composer step={step} placeholder="Or just type it, like “mostly girls in college”" onSend={(t) => onSend({ text: t }, t)} />}
    </div>
  );
}

function CategoryAnswer({ step, draft, facets, onSend, noType }: AnswerProps) {
  const any = step.anyValue!;
  // Nothing pre-ticked: the brand picks, or lets Kindred decide (user, 2026-11-27).
  const [picked, setPicked] = useState<string[]>([]);
  const decide = step.options!.find((o) => o.value === KINDRED_DECIDES)!;
  const counts = useMemo(
    () =>
      Object.fromEntries(
        step.options!.filter((o) => o.value !== KINDRED_DECIDES).map((o) => [
          o.value,
          countMatches(facets, { ...draft, categories: o.value === any ? [] : ([o.value] as never) }),
        ]),
      ) as Record<string, number>,
    [step, draft, facets, any],
  );
  const ordered = useMemo(() => {
    const cats = step.options!.filter((o) => o.value !== any && o.value !== KINDRED_DECIDES);
    cats.sort((a, b) => counts[b.value] - counts[a.value]);
    return [...cats, step.options!.find((o) => o.value === any)!];
  }, [step, counts, any]);

  const toggle = (v: string) => {
    if (v === any) return setPicked(picked.includes(any) ? [] : [any]);
    const rest = picked.filter((p) => p !== any);
    setPicked(rest.includes(v) ? rest.filter((p) => p !== v) : [...rest, v]);
  };
  const live = picked.includes(any) ? counts[any] : picked.length ? countMatches(facets, { ...draft, categories: picked as never }) : 0;
  const label = picked.includes(any) ? "All of them" : picked.join(", ");

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={step.question}>
        {ordered.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={picked.includes(o.value)}
            disabled={counts[o.value] === 0}
            onClick={() => toggle(o.value)}
            className="chip disabled:opacity-40"
          >
            {o.label}
            <span className="ml-1.5 opacity-60">{counts[o.value]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Fit n={live} />
        <button type="button" disabled={live === 0} onClick={() => onSend(picked, label)} className="btn btn-primary h-10 px-5 text-sm">
          Lock these in
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-dashed border-line p-3 pl-4">
        <p className="min-w-0 flex-1 text-sm text-muted">Not sure? Kindred picks the kinds of creators that fit your brand.</p>
        <button type="button" onClick={() => onSend([KINDRED_DECIDES], decide.label)} className="btn btn-ghost h-10 px-5 text-sm">
          {decide.label}
        </button>
      </div>
      {!noType && <Composer step={step} placeholder="Or type it, like “food and lifestyle creators”" onSend={(t) => onSend({ text: t }, t)} />}
    </div>
  );
}

function CreatorAnswer({ step, draft, facets, onSend, noType }: AnswerProps) {
  const any = step.anyValue!;
  // pre-picked when the brand said who the product is for (lib/brief buyersFromWords); the brand can switch it
  const [gender, setGender] = useState<string | null>(draft.creator_gender ?? null);
  const [langs, setLangs] = useState<string[]>([any]);
  const toggle = (v: string) => {
    if (v === any) return setLangs([any]);
    const rest = langs.filter((p) => p !== any);
    const next = rest.includes(v) ? rest.filter((p) => p !== v) : [...rest, v];
    setLangs(next.length ? next : [any]);
  };
  const live = countMatches(facets, {
    ...draft,
    creator_gender: (gender ?? "any") as Draft["creator_gender"],
    languages: langs.includes(any) ? [] : langs,
  });
  const label = gender
    ? `${CREATOR_GENDERS.find((g) => g.value === gender)!.label}, ${langs.includes(any) ? "any language" : langs.map((l) => LANGUAGES.find((x) => x.id === l)!.label).join(", ")}`
    : "";

  return (
    <div className="grid gap-3">
      <div className="card grid gap-5 p-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Creator">
          {CREATOR_GENDERS.map((o) => (
            <button key={o.value} type="button" aria-pressed={gender === o.value} onClick={() => setGender(o.value)} className="chip">
              {o.label}
            </button>
          ))}
        </div>
        <div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Language">
            {step.options!.map((o) => (
              <button key={o.value} type="button" aria-pressed={langs.includes(o.value)} onClick={() => toggle(o.value)} className="chip">
                {o.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Creators whose reels have no talking (music only) show up when you pick no language.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Fit n={live} />
          <button
            type="button"
            disabled={!gender || live === 0}
            onClick={() => onSend({ creator_gender: gender, languages: langs }, label)}
            className="btn btn-primary h-11 px-6"
          >
            {gender ? "Find my creators" : "Pick female, male or either"}
          </button>
        </div>
      </div>
      {!noType && <Composer step={step} placeholder="Or type it, like “female, hindi or english”" onSend={(t) => onSend({ text: t }, t)} />}
    </div>
  );
}
