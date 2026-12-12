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

/** Tells the sidebar (ChatFrame) the search's name as soon as an answer gives it one: the product, else the brand's
 *  name (the same rule as the saved title in lib/searches.ts). No server round trip: a page refresh after every
 *  answer could clash with a deploy and leave the chat stuck. */
export const SEARCH_NAME_EVENT = "kindred:search-name";
function announceName(v: ChatView) {
  const b = v.brief as { product?: string; brand?: { name?: string } };
  const name = b?.product || b?.brand?.name;
  if (name && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SEARCH_NAME_EVENT, { detail: { id: v.id, name } }));
}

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
      : Math.min(250 + next.text.length * 5, 650); // 2026-12-11: was up to 1.4 s a line; with a slow answer it felt stuck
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

  /* The chat must never sit stuck (user, 2026-12-11: "search karte hai tab bheech mai chat atak raha hai"). When an
     answer request fails or takes too long (a slow network, a server restart during a deploy, a dropped connection),
     the server may still have saved the answer and the next question. So the chat asks for the saved chat
     (GET /api/searches/:id) and carries on from there; only if the server did not move on does it say "try again". */
  const catchUp = async (before: number): Promise<boolean> => {
    try {
      const r = await fetch(`/api/searches/${view.id}`, { cache: "no-store" });
      if (!r.ok) return false;
      const j = (await r.json()) as ChatView;
      if (!Array.isArray(j.messages) || (j.messages.length <= before && j.status === view.status)) return false;
      setView(j);
      setShown(Math.min(before + 1, j.messages.length));
      setPrefill(null);
      setFinding(j.status === "done");
      announceName(j);
      return true;
    } catch {
      return false;
    }
  };

  const send: Send = async (value, label) => {
    if (!step || busy) return;
    setBusy(true);
    setNote(null);
    setPending(label);
    const last = step.id === "creator";
    if (last) setFinding(true);
    const before = view.messages.length;
    // the last answer runs the AI review (up to ~60 s on the server); the others take a few seconds
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), last ? 75_000 : 35_000);
    try {
      const r = await fetch(`/api/searches/${view.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: step.id, value }),
        signal: ctrl.signal,
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace(`/login?next=/find/${view.id}`);
      if (!r.ok) throw new Error(j.error ?? "Hmm, that didn't go through. Try again?");
      setView(j as ChatView);
      setShown(before + 1); // the brand's own message shows at once; Kindred's lines follow one by one
      setPrefill(null);
      announceName(j as ChatView);
      // the card stays until the results open; any other outcome closes it
      if (last && (j as ChatView).status !== "done") setFinding(false);
    } catch (e) {
      if (await catchUp(before)) return;
      setFinding(false);
      setNote(ctrl.signal.aborted ? "That took longer than it should. Please try again." : (e as Error).message);
    } finally {
      clearTimeout(timer);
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

  // One message box pinned at the bottom, like ChatGPT (user, 2026-12-11). The tap answers (chips, slider, Yes/No)
  // sit in the conversation under Kindred's question; typing an answer goes through the box below.
  const ready = !busy && !revealing && view.status !== "done";
  const boxStep: Step = agent ? AGENT_STEP : (step ?? AGENT_STEP);
  const canType = ready && (agent ? true : Boolean(step && step.kind !== "choice"));
  const boxPlaceholder = !ready
    ? "Kindred is typing…"
    : agent
      ? !view.brief.about
        ? "Tell Kindred about your brand and the creators you want"
        : "Or just tell Kindred, e.g. “female creators, Hindi or English”"
      : !step || step.kind === "choice"
        ? "Pick an option above"
        : (TYPE_HINT[step.kind] ?? step.placeholder ?? "Message Kindred");
  const boxSend = (t: string) => {
    if (agent) return ask(t);
    if (!step) return;
    if (step.kind === "text") send(t, t);
    else send({ text: t }, t);
  };

  // min-h-0: without it this column grows as tall as the conversation, so the message box and the tap answers slide
  // below the screen and the chat looks stuck (user, 2026-12-11). The list above the box scrolls instead.
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[768px] px-4 pb-6 pt-8 md:px-6">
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

      {/* A typed question has no buttons under it, so say where the answer goes (user, 2026-12-11: the chat looked
          stuck on "Which product should creators hype first?"). */}
      {ready && !agent && step?.kind === "text" && (
        <p className="rise mt-5 text-[15px] font-semibold text-accent-text">Type your answer in the box below ↓</p>
      )}
      {ready && step && step.kind !== "text" && (
        <div className="rise mt-5">
          <Answer
            key={`${step.id}-${view.messages.length}`}
            step={step}
            draft={view.brief}
            facets={facets}
            suggest={suggest}
            suggests={suggests}
            onSend={send}
          />
        </div>
      )}
      <div ref={bottom} className="h-2" />
        </div>
      </div>

      <div className="shrink-0 bg-bg px-4 pb-3 md:px-6">
        <div className="mx-auto max-w-[768px]">
          <Composer
            key={`${boxStep.id}-${view.messages.length}-${ready}`}
            step={boxStep}
            disabled={!canType}
            initial={prefill && (agent || prefill.step === step?.id) ? prefill.text : undefined}
            placeholder={boxPlaceholder}
            onSend={boxSend}
          />
          <p className="mt-2 text-center text-xs text-muted">
            Kindred picks creators from their real reels. Check a creator&rsquo;s page before you reach out.
          </p>
        </div>
      </div>
    </div>
  );
}

/** What the message box says when a question also has tap answers above it. */
const TYPE_HINT: Partial<Record<Step["kind"], string>> = {
  range: "Or type it, like “20k to 50k”",
  single: "Or just type it, like “mostly girls in college”",
  multi: "Or type it, like “food and lifestyle creators”",
  creator: "Or type it, like “female, hindi or english”",
};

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
            : "whitespace-pre-wrap text-[16.5px] leading-[1.7] text-ink"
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
    <li className={`rise group grid max-w-[75%] justify-self-end ${gap ? "mt-6" : ""}`}>
      <p className="whitespace-pre-wrap rounded-[24px] bg-surface-2 px-5 py-2.5 text-[16px] leading-relaxed text-ink">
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

function Answer(p: AnswerProps) {
  const props = { ...p, noType: true }; // typing goes through the box pinned at the bottom
  if (props.step.kind === "text") return null;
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
  placeholder,
  initial = "",
  disabled = false,
}: {
  step: Step;
  onSend: (t: string) => void;
  placeholder?: string;
  initial?: string;
  disabled?: boolean;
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
    if (listening || working || disabled) return;
    const t = text.trim();
    if (t.length >= 2) onSend(t);
  };
  return (
    <form
      className={`flex flex-wrap items-end gap-2 rounded-[28px] border border-line bg-surface p-2.5 pl-5 shadow-[0_10px_30px_-18px_rgb(58_41_32/0.45)] focus-within:border-muted/60 ${disabled ? "opacity-70" : ""}`}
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
        autoFocus={!disabled && step.kind === "text"}
        disabled={disabled}
        rows={1}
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
        className="composer-input max-h-52 min-h-10 flex-1 resize-none bg-transparent py-2 text-base text-ink [field-sizing:content] placeholder:text-muted disabled:cursor-not-allowed"
      />
      {canSpeak && !disabled && (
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
        disabled={disabled || text.trim().length < 2 || listening || working}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-opacity hover:opacity-90 disabled:bg-line disabled:text-muted"
        aria-label="Send"
        title="Send"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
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
  // Nothing pre-ticked. "Let Kindred decide" comes first and can be picked together with the brand's own kinds, or
  // alone, or not at all (user, 2026-11-27 and 2026-12-12).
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
    return [decide, ...cats, step.options!.find((o) => o.value === any)!];
  }, [step, counts, any, decide]);

  const toggle = (v: string) => {
    if (v === any) return setPicked(picked.includes(any) ? [] : [any]);
    const rest = picked.filter((p) => p !== any);
    setPicked(rest.includes(v) ? rest.filter((p) => p !== v) : [...rest, v]);
  };
  const kindred = picked.includes(KINDRED_DECIDES);
  const own = picked.filter((p) => p !== KINDRED_DECIDES && p !== any);
  const live = picked.includes(any) ? counts[any] : own.length ? countMatches(facets, { ...draft, categories: own as never }) : 0;
  const label = picked.includes(any) ? "All of them" : [kindred ? decide.label : null, ...own].filter(Boolean).join(", ");
  const ready = kindred || live > 0;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={step.question}>
        {ordered.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={picked.includes(o.value)}
            disabled={o.value !== KINDRED_DECIDES && counts[o.value] === 0}
            onClick={() => toggle(o.value)}
            className="chip disabled:opacity-40"
          >
            {o.label}
            {o.value !== KINDRED_DECIDES && <span className="ml-1.5 opacity-60">{counts[o.value]}</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {kindred ? (
          <p className="text-sm text-muted">{own.length ? "Kindred adds the kinds that fit your brand to your picks." : "Kindred picks the kinds of creators that fit your brand."}</p>
        ) : (
          <Fit n={live} />
        )}
        <button type="button" disabled={!ready} onClick={() => onSend(picked, label)} className="btn btn-primary h-10 px-5 text-sm">
          Lock these in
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
