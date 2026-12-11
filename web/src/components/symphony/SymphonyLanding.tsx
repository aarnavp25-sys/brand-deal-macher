"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { AccessMenu } from "../landing/AccessMenu";
import { createRivers, type Rivers } from "./rivers";
import { GateScene } from "./GateScene";
import "./symphony.css";

/*
  Home page "Symphony" (2026-12-11). Made after unseen's "The Symphony of Vines" (studied, not copied: our own code,
  drawing and words). The user: "symphony of vines ko bhagwan manke ... humare site ko kaise laa sakte hai".

  One world, one story:
    The gate   a sepia photograph at dusk, a wrought-iron gate; "Enter the experience" swings it open
    Chapter 1  The Land of Creators   the land beyond the gate; your cursor carves a path into it
    Chapter 2  The Reading            the land turns warm; what Kindred reads for you
    Chapter 3  The Meeting            three letters of introduction, outreach, and "Find your kind"
  Then a quiet page for the practical part (how it works, questions) and the footer, so it stays a product site.
  Scroll flies the camera; each beat arrives out of a blur and leaves the same way. Sample creators are labelled.
*/

type Beat =
  | { ch: number; kind: "title"; num: string; name: string; line: string; hint?: string }
  | { ch: number; kind: "cap"; pos: "l" | "c" | "r"; text: string }
  | { ch: number; kind: "letters" }
  | { ch: number; kind: "final" };

const BEATS: Beat[] = [
  { ch: 0, kind: "title", num: "One", name: "The Land of Creators", line: "Land of creators", hint: "Use your cursor to carve a path." },
  { ch: 0, kind: "cap", pos: "l", text: "Beyond the gate: Instagram creators across India, each with 5K to 100K followers." },
  { ch: 0, kind: "cap", pos: "c", text: "Every one posted a reel in the last 45 days. Every one a real creator, never a shop or a repost page." },
  { ch: 1, kind: "title", num: "Two", name: "The Reading", line: "Reading", hint: "Move your cursor across the land." },
  { ch: 1, kind: "cap", pos: "r", text: "Tell Kindred what you sell, in your own words. Type it or say it." },
  { ch: 1, kind: "cap", pos: "l", text: "It reads each creator’s last twelve reels, their real numbers, the language they speak and the brands they have worked with." },
  { ch: 2, kind: "title", num: "Three", name: "The Meeting", line: "Meeting" },
  { ch: 2, kind: "letters" },
  { ch: 2, kind: "cap", pos: "c", text: "Write your offer once. Kindred emails each creator from your own Gmail, follows up on its own, and every email has a one-click opt-out." },
  { ch: 2, kind: "final" },
];

const LETTERS = [
  { col: "Niche", who: "Home baking creator", s: 91 },
  { col: "Category", who: "Dessert recipe creator", s: 87 },
  { col: "Trending", who: "Pune food vlogger", s: 84 },
];

const STEPS = [
  ["Tell us your brand", "Type or say what you sell. Kindred tells you what it understood, so you know it got it right."],
  ["Tap what you need", "The kinds of creators, how big, who buys from you and the language they scroll in."],
  ["Meet your creators", "Three columns, niche, category and trending, ranked by a Kindred Score made for your brand."],
];

const FAQ: [string, string][] = [
  ["Which creators are on Kindred?", "Instagram creators based in India with 5K to 100K followers, who posted a reel in the last 45 days and run a real creator account, not a shop or a repost page."],
  ["How is the Kindred Score worked out?", "It is made for your brand: how close a creator’s reels are to your product, how well their audience matches your buyers, whether they show up on camera, and their engagement and reach."],
  ["Where does the data come from?", "Public Instagram profiles and the reels themselves. Never private data or follower lists. Audience details are estimated unless a creator shares them, and are marked as estimated."],
  ["How do I reach the creators?", "Write your offer once. Kindred sends a personal email to each creator from your own Gmail, sends a follow-up on its own, and every email has a one-click opt-out."],
  ["I’m a creator. How do I get found?", "Log in with Instagram to get verified, choose how brands reach you and say if you’re open to barter. You can ask for your data to be removed at any time."],
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function SymphonyLanding() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<HTMLDivElement>(null);
  const beatEls = useRef<(HTMLDivElement | null)[]>([]);
  const lenisRef = useRef<Lenis | null>(null);
  const riversRef = useRef<Rivers | null>(null);
  const gateRef = useRef<"closed" | "opening" | "open">("closed");
  const [gate, setGate] = useState<"closed" | "opening" | "open">("closed");
  const [menu, setMenu] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [inStory, setInStory] = useState(false);

  // the land, the smooth scroll and the beats: one loop
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = matchMedia("(max-width: 700px), (pointer: coarse)").matches;
    const terrain = canvas.current ? createRivers(canvas.current, { reduced, mobile }) : null;
    riversRef.current = terrain;
    const lenis = reduced ? null : new Lenis({ lerp: 0.08, wheelMultiplier: 0.85 });
    lenisRef.current = lenis;
    if (lenis) lenis.stop(); // the gate holds the page until you enter
    const n = BEATS.length;
    let raf = 0, last = performance.now(), lastCh = -1, lastIn = false;

    const frame = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      lenis?.raf(now);
      const el = run.current;
      const y = lenis ? lenis.scroll : scrollY;
      const span = el ? el.offsetHeight - innerHeight : 1;
      const p = Math.min(1, Math.max(0, y / Math.max(1, span)));
      const f = p * (n - 1);
      const i = Math.min(n - 2, Math.floor(f));
      const chF = BEATS[i].ch + (BEATS[i + 1].ch - BEATS[i].ch) * (f - i);
      terrain?.set(p, chF / 2);
      terrain?.setPaused(gateRef.current === "closed" || y > span + innerHeight * 0.9 || document.hidden);
      terrain?.tick(dt);
      // each beat arrives out of a blur at its place in the flight, and leaves the same way
      beatEls.current.forEach((b, k) => {
        if (!b) return;
        const local = f - k;
        const o = k === n - 1 ? smooth(-0.5, -0.2, local) : 1 - smooth(0.24, 0.48, Math.abs(local));
        b.style.opacity = o.toFixed(3);
        b.style.filter = o > 0.98 ? "none" : `blur(${((1 - o) * 14).toFixed(1)}px)`;
        b.style.transform = `translate3d(0, ${(-(k === n - 1 ? Math.min(local, 0) : local) * 28).toFixed(1)}px, 0)`;
        b.style.visibility = o < 0.01 ? "hidden" : "visible";
        b.style.pointerEvents = o > 0.6 ? "auto" : "none";
      });
      const c = BEATS[Math.round(f)].ch;
      if (c !== lastCh) {
        lastCh = c;
        setChapter(c);
      }
      const story = y < span + innerHeight * 0.3;
      if (story !== lastIn) {
        lastIn = story;
        setInStory(story);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onMove = (e: PointerEvent) => terrain?.pointer(e.clientX / innerWidth, 1 - e.clientY / innerHeight);
    const onResize = () => terrain?.resize();
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", onResize);
      lenis?.destroy();
      terrain?.dispose();
    };
  }, []);

  // the gate: lock the page until it opens; Enter, a click or the first scroll opens it
  useEffect(() => {
    if (gate !== "closed") return;
    document.documentElement.classList.add("sy-locked");
    const open = () => setGate("opening");
    const onWheel = () => open();
    const onKey = (e: KeyboardEvent) => (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") && open();
    addEventListener("wheel", onWheel, { passive: true, once: true });
    addEventListener("touchmove", onWheel, { passive: true, once: true });
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("touchmove", onWheel);
      removeEventListener("keydown", onKey);
    };
  }, [gate]);
  useEffect(() => {
    gateRef.current = gate;
    if (gate !== "closed") riversRef.current?.setIntro(1);
  }, [gate]);
  useEffect(() => {
    if (gate !== "opening") return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      setGate("open");
      document.documentElement.classList.remove("sy-locked");
      lenisRef.current?.start();
    }, reduced ? 0 : 3100);
    return () => clearTimeout(t);
  }, [gate]);

  const goTo = (k: number) => {
    const el = run.current;
    if (!el) return;
    const y = (k / (BEATS.length - 1)) * (el.offsetHeight - innerHeight);
    if (lenisRef.current) lenisRef.current.scrollTo(y, { duration: 2.4 });
    else scrollTo({ top: y });
  };
  const skip = () => {
    const el = run.current;
    if (!el) return;
    const f = (scrollY / (el.offsetHeight - innerHeight)) * (BEATS.length - 1);
    const next = BEATS.findIndex((b, k) => k > Math.round(f) && b.kind === "title");
    goTo(next === -1 ? BEATS.length - 1 : next);
  };
  const toChapter = (c: number) => {
    setMenu(false);
    if (gate === "closed") setGate("opening");
    goTo(BEATS.findIndex((b) => b.ch === c && b.kind === "title"));
  };
  const toFaq = () => {
    setMenu(false);
    if (gate === "closed") setGate("opening");
    const el = document.getElementById("questions");
    if (el && lenisRef.current) lenisRef.current.scrollTo(el, { duration: 2.4 });
    else el?.scrollIntoView();
  };

  const titles = BEATS.filter((b): b is Extract<Beat, { kind: "title" }> => b.kind === "title");

  return (
    <div className="sy">
      <canvas ref={canvas} className="sy-land" aria-hidden />
      <div className="sy-vignette" aria-hidden />
      <div className="sy-grain" aria-hidden />

      <header className="sy-head">
        <button type="button" className="sy-ring" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          <span aria-hidden>{menu ? "×" : "i"}</span>
        </button>
        <Link className="sy-estate" href="/">
          Kindred
        </Link>
        <AccessMenu className="sy-pill" />
      </header>

      {/* the menu: chapters, then the practical links */}
      <div className={`sy-menu ${menu ? "is-open" : ""}`} aria-hidden={!menu}>
        <nav aria-label="Chapters">
          {titles.map((t) => (
            <button key={t.num} type="button" tabIndex={menu ? 0 : -1} onClick={() => toChapter(t.ch)}>
              <small>Chapter {t.num.toLowerCase()}</small>
              <span>
                <em>The</em> {t.line}
              </span>
            </button>
          ))}
        </nav>
        <div className="sy-menu-links">
          <a href="/dashboard" tabIndex={menu ? 0 : -1}>For brands</a>
          <a href="/creators" tabIndex={menu ? 0 : -1}>For creators</a>
          <a href="/login" tabIndex={menu ? 0 : -1}>Sign in</a>
          <button type="button" tabIndex={menu ? 0 : -1} onClick={toFaq}>Questions</button>
        </div>
      </div>

      {/* ---------- the gate ---------- */}
      {gate !== "open" && <GateScene opening={gate === "opening"} onEnter={() => setGate("opening")} />}

      {/* ---------- the story: beats over the land ---------- */}
      <div ref={run} className="sy-run" style={{ height: `${BEATS.length * 100}vh` }}>
        <div className="sy-beats">
          {BEATS.map((b, k) => (
            <div key={k} ref={(el) => void (beatEls.current[k] = el)} className={`sy-beat is-${b.kind} ${b.kind === "cap" ? `at-${b.pos}` : ""}`}>
              {b.kind === "title" && (
                <>
                  <p className="sy-kick">Chapter {b.num.toLowerCase()}</p>
                  <h2 className="sy-caps sy-gold">
                    <span className="sy-the">The</span>
                    {b.line}
                  </h2>
                  {b.hint && (
                    <p className="sy-hint">
                      <span aria-hidden>▲</span>
                      {b.hint}
                    </p>
                  )}
                </>
              )}
              {b.kind === "cap" && <p className="sy-cap">{b.text}</p>}
              {b.kind === "letters" && (
                <div className="sy-letters-wrap">
                  <p className="sy-cap is-small">Your kind, ranked by a Kindred Score made for your brand</p>
                  <div className="sy-letters" aria-label="Sample: three creators for a home bakery">
                    {LETTERS.map((l) => (
                      <div className="sy-letter" key={l.col}>
                        <small>{l.col}</small>
                        <b>{l.who}</b>
                        <span>{l.s}</span>
                      </div>
                    ))}
                  </div>
                  <p className="sy-sample">Sample creators</p>
                </div>
              )}
              {b.kind === "final" && (
                <>
                  <p className="sy-kick">Your next collab</p>
                  <h2 className="sy-caps sy-gold is-final">
                    <span className="sy-the">Find</span>
                    your kind
                  </h2>
                  <AccessMenu className="sy-enter is-solid" align="start" />
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* chapter ring, bottom left; skip, bottom centre (only during the story) */}
      <div className={`sy-chapter ${gate === "open" && inStory ? "is-on" : ""}`} aria-live="polite">
        <span className="sy-ring is-num">{chapter + 1}</span>
        <span>{titles[chapter]?.name}</span>
      </div>
      <button type="button" className={`sy-skip ${gate === "open" && inStory ? "is-on" : ""}`} onClick={skip}>
        Skip chapter
      </button>

      {/* ---------- the practical page ---------- */}
      <section className="sy-after" id="questions">
        <div className="sy-after-in">
          <p className="sy-kick is-dark">How it works</p>
          <h2 className="sy-caps is-dark">
            <span className="sy-the">In</span>three steps
          </h2>
          <ol className="sy-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span>{["I", "II", "III"][i]}</span>
                <b>{t}</b>
                <p>{d}</p>
              </li>
            ))}
          </ol>
          <div className="sy-faq">
            <h2 className="sy-caps is-dark is-mid">
              <span className="sy-the">Good</span>to know
            </h2>
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <i aria-hidden />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
        <footer className="sy-foot">
          <p className="sy-foot-word">Kindred</p>
          <nav aria-label="Footer">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/data-deletion">Delete your data</a>
            <a href="/creators">For creators</a>
          </nav>
          <p className="sy-foot-note">
            Made for India’s growing brands and creators. Creator data comes from public Instagram profiles; audience is
            estimated unless a creator shares it.
          </p>
        </footer>
      </section>
    </div>
  );
}
