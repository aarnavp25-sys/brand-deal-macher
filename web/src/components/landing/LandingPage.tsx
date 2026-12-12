"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AccessMenu } from "./AccessMenu";
import { initLanding } from "./motion";
import { GateIntro } from "../gate/GateIntro";
import "../../app/landing.css";

/*
  The Kindred home page, redesign v2 (2026-12-11), built as one story in one world.

  The idea: Kindred means "your kind". Every creator is a thread; 848 of them hang in an Ivory mist, each ending in a
  small bead. A growing brand walks into this forest and cannot tell them apart. Kindred reads every thread (the world
  dips into Neel, the dye bath), then your brand's own Kesar thread runs ahead between the creators, ties itself to the
  few who are your kind, carries your message to them, and finally the camera rises to show the whole weave.

  One world (scene.ts, Three.js), one camera, one thread, one light. The page only scrolls through it: each chapter
  below is a sticky title card; its lines rise in once, and it dissolves as the camera moves on. Motion lives in
  motion.ts (Lenis smooth scroll + GSAP), gated by prefers-reduced-motion. Sample creators are labelled as samples,
  with no handles. Figures are those of 2026-11-30. No full stop at the end of headings.
  Palette since 2026-12-12: the gate's colours, Ash #E1D9D1, Umber #332F22, Gold #C99A6E (Bronze #9C6E49 for gold
  words on Ash); Ivory/Neel/Kesar are gone. Bodoni Moda + Instrument Sans.

  Home (2026-12-12, the user: "starting wala ... gate wala ... enter dabayega, uske baad thread wala"): with `gate`,
  the 3D gate (components/gate/GateIntro, made step by step with the user) stands in front of this world: loader,
  gate among trees, title, "Enter experience". Only that button goes on: the doors swing open, the camera passes
  through, and the thread world clears out of the mist behind it with the hero. /preview/thread shows the world alone.
*/

export const CHAPTER_NAMES = ["Your kind", "Any brand", "Why Kindred", "How it works", "Your matches", "Reach out", "For creators", "Begin"];

// Examples typed into the hero search box (realistic brand types, never hyper-niche).
const BRIEFS = [
  "We bake eggless cakes and cookies in Pune",
  "Handmade cotton kurtas for women, made in Jaipur",
  "Clean skincare for oily skin, made in India",
  "Small-batch soy candles with desi scents",
];

const BRAND_TYPES = ["Clothing", "Skincare", "Home bakery", "Jewellery", "Candles", "Fitness", "Home decor", "Coffee", "Pickles", "Tech gadgets"];

// the three sample creators; in "Reach out" each is reached on a different channel (the user, 2026-12-12: show email,
// WhatsApp and Instagram as ready; WhatsApp and Instagram are being built)
const SAMPLE = [
  { col: "Niche", who: "Home baking creator", s: 91, sent: "WhatsApp sent" },
  { col: "Category", who: "Dessert recipe creator", s: 87, sent: "Email sent" },
  { col: "Trending", who: "Pune food vlogger", s: 84, sent: "Instagram DM sent" },
];

const FAQ: [string, string][] = [
  [
    "Which creators are on Kindred?",
    "Instagram creators based in India with 5K to 100K followers, who posted a reel in the last 45 days and run a real creator account, not a shop or a repost page.",
  ],
  [
    "How is the Kindred Score worked out?",
    "It is made for your brand: how close a creator’s reels are to your product, how well their audience matches your buyers, whether they show up on camera, and their engagement and reach. The same creator can score differently for two brands.",
  ],
  [
    "Where does the data come from?",
    "Public Instagram profiles and the reels themselves: views, likes, comments, what they post and how often. Never private data or follower lists. Audience details are estimated unless a creator shares them, and are marked as estimated.",
  ],
  [
    "How do I reach the creators?",
    "Write your offer once. Kindred sends each creator a personal message on email, WhatsApp or Instagram DM, linking their reel that fits your product, sends a follow-up on its own, and every creator can opt out in one click.",
  ],
  [
    "I’m a creator. How do I get found?",
    "Log in with Instagram to get verified, choose how brands reach you and say if you’re open to barter. You can also ask for your data to be removed at any time.",
  ],
];

function Roll({ text }: { text: string }) {
  return (
    <span className="k-roll" aria-hidden>
      {[0, 1].map((k) => (
        <span className="k-roll-row" key={k}>
          {text.split("").map((ch, i) => (
            <span key={i} style={{ ["--i" as string]: i }}>
              {ch === " " ? " " : ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

function Lines({ lines, className = "" }: { lines: React.ReactNode[]; className?: string }) {
  return (
    <>
      {lines.map((l, i) => (
        <span className={`ln ${className}`} key={i}>
          <span>{l}</span>
        </span>
      ))}
    </>
  );
}

type GateState = "closed" | "opening" | "open";

export function LandingPage({ gate: withGate = false }: { gate?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [gate, setGate] = useState<GateState>(withGate ? "closed" : "open");
  const entered = useRef<() => void>(() => {});
  useEffect(() => {
    if (!root.current || !canvas.current) return;
    const opened = withGate ? new Promise<void>((ok) => (entered.current = ok)) : undefined;
    return initLanding(root.current, canvas.current, { gate: opened });
  }, [withGate]);

  // the gate holds the page until "Enter experience" is pressed; nothing else opens it (the user, 2026-12-12: clicks,
  // taps and scrolls on the gate never go on; GateIntro answers them with a nudge of the button)
  useEffect(() => {
    if (gate === "closed") document.documentElement.classList.add("k-gated");
  }, [gate]);
  useEffect(() => {
    if (gate !== "opening") return;
    entered.current();
    document.cookie = "k_entered=1; path=/; samesite=lax"; // home links skip the gate for the rest of this session
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      setGate("open");
      document.documentElement.classList.remove("k-gated");
    }, reduced ? 0 : 3950);
    return () => clearTimeout(t);
  }, [gate]);
  useEffect(() => () => document.documentElement.classList.remove("k-gated"), []);

  return (
    <div ref={root} className="k" data-mood="day">
      {gate !== "open" && (
        <div className="k-gatewrap">
          <GateIntro opening={gate === "opening"} onEnter={() => setGate("opening")} />
        </div>
      )}
      <canvas ref={canvas} className="k-world" aria-hidden />
      <div className="k-grain" aria-hidden />

      {/* ---------- intro: the name, and the first length of thread ---------- */}
      <div className="k-intro" data-intro aria-hidden>
        <p className="k-intro-word">
          {"Kindred".split("").map((ch, i) => (
            <span className="ch" key={i}>
              <span>{ch}</span>
            </span>
          ))}
        </p>
        <span className="k-intro-thread" />
      </div>

      {/* ---------- nav (never hides) ---------- */}
      <header className="k-nav">
        <a className="k-word" href="#top" data-goto="0" aria-label="Kindred, back to the top">
          Kindred
        </a>
        <nav className="k-links" aria-label="Main">
          <a href="#how" data-goto="3" aria-label="How it works">
            <Roll text="How it works" />
          </a>
          <a href="#profile" data-goto="2" aria-label="Why Kindred">
            <Roll text="Why Kindred" />
          </a>
          <a href="/creators" aria-label="For creators">
            <Roll text="For creators" />
          </a>
          <a href="#faq" aria-label="Questions">
            <Roll text="FAQ" />
          </a>
        </nav>
        <div className="k-nav-cta">
          <AccessMenu label="Sign in" className="k-signin" arrow={false} />
          <AccessMenu className="k-pill k-pill-sq" />
        </div>
      </header>

      {/* ---------- chapter index ---------- */}
      <ol className="k-index" aria-label="Chapters">
        {CHAPTER_NAMES.map((n, i) => (
          <li key={n}>
            <button type="button" data-goto={i} data-index={i}>
              <span className="k-index-n">0{i + 1}</span>
              <span className="k-index-t">{n}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* ---------- the three creators the thread finds (follow their beads in the world) ---------- */}
      <div className="k-tags" aria-hidden>
        {SAMPLE.map((c) => (
          <div className="k-tag" data-tag key={c.col}>
            <div className="k-tag-box">
              <span className="k-tag-col">
                {c.col}
                <em className="k-tag-sent">{c.sent}</em>
              </span>
              <b>{c.who}</b>
              <span className="k-tag-score" title="Kindred Score">
                {c.s}
              </span>
            </div>
          </div>
        ))}
        <span className="k-tag-note">Sample</span>
      </div>

      <main id="top" className="k-story">
        {/* 0 · your kind: the promise, and the product's own search box */}
        <section className="k-ch k-ch-hero" data-ch="0">
          <div className="k-card is-center">
            <p className="k-kicker" data-fade>
              Instagram creators for India’s growing brands
            </p>
            <h1 className="k-h1" data-lines>
              <Lines lines={["Find the creators", <>who are <em>your kind</em></>]} />
            </h1>
            <p className="k-lead" data-fade>
              Tell Kindred what you sell. Get Instagram creators with 5K to 100K followers whose reels and audience fit your
              brand, ranked for you, and reach them in one go.
            </p>
            <div className="k-search" data-fade>
              <span className="k-search-icon" aria-hidden>
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </span>
              <span className="k-search-text" data-briefs={JSON.stringify(BRIEFS)} aria-label="For example: we bake eggless cakes and cookies in Pune">
                {BRIEFS[0]}
              </span>
              <a href="/dashboard" className="k-pill">
                Find creators <span aria-hidden>→</span>
              </a>
            </div>
            <p className="k-note" data-fade>
              Sign in with Google. Your searches stay private to you.
            </p>
          </div>
          <p className="k-scrollhint" data-hint aria-hidden>
            <span />
            Scroll
          </p>
        </section>

        {/* 1 · any brand */}
        <section className="k-ch" id="brands" data-ch="1">
          <div className="k-card is-left">
            <p className="k-kicker" data-fade>
              Made for growing brands
            </p>
            <h2 className="k-h2" data-lines>
              <Lines lines={["Whatever you sell,", "find the creators", <em key="w">your buyers watch</em>]} />
            </h2>
            <ul className="k-chips" data-fade aria-label="Kinds of brands">
              {BRAND_TYPES.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="k-lead" data-fade>
              Kindred matches you with creators who already make reels close to your product, for buyers like yours. No
              lists sorted by follower count.
            </p>
          </div>
        </section>

        {/* 2 · why Kindred: the dark chapter's own hero (the user, 2026-12-12: a moment that sells; no telling brands
            how creators are read) */}
        <section className="k-ch" id="profile" data-ch="2">
          <div className="k-card is-center k-why">
            <p className="k-kicker" data-fade>
              Made for brands like yours
            </p>
            <h2 className="k-hwhy" data-lines>
              <Lines lines={["Stop scrolling for creators.", <em key="w">Start collaborating</em>]} />
            </h2>
            <p className="k-lead" data-fade>
              Tell Kindred what you sell. Get creators who already fit your brand, ranked for you and ready to reach. No
              endless lists, no guesswork, no messages into the void.
            </p>
            <div className="k-ctas is-center" data-fade>
              <a href="/dashboard" className="k-pill k-pill-lg">
                Find your creators <span aria-hidden>→</span>
              </a>
            </div>
            <p className="k-note" data-fade>
              Sign in with Google to start.
            </p>
          </div>
        </section>

        {/* 3 · how it works */}
        <section className="k-ch" id="how" data-ch="3">
          <div className="k-card is-left">
            <p className="k-kicker" data-fade>
              How it works
            </p>
            <h2 className="k-h2" data-lines>
              <Lines lines={["Tell Kindred about your brand,", <>in <em>your own words</em></>]} />
            </h2>
            <div className="k-brief" data-fade aria-label="Sample: a home bakery describes itself and Kindred replies">
              <p className="k-brief-you">
                <span className="k-brief-who">You · sample</span>
                <span data-type="We bake eggless cakes and cookies in Pune and deliver across the city">
                  We bake eggless cakes and cookies in Pune and deliver across the city
                </span>
              </p>
              <p className="k-brief-ai" data-understood>
                <span className="k-brief-who">Kindred</span>
                This is what we have understood: a home bakery, eggless cakes and cookies, delivered in Pune
              </p>
            </div>
            <ol className="k-steps" data-fade>
              <li>
                <b>01</b>Type it or say it
              </li>
              <li>
                <b>02</b>Tap what you need: kinds of creators, size, buyers, language
              </li>
              <li>
                <b>03</b>Get your creators, ranked for your brand
              </li>
            </ol>
          </div>
        </section>

        {/* 4 · the match */}
        <section className="k-ch" id="match" data-ch="4">
          <div className="k-card is-left is-low">
            <p className="k-kicker" data-fade>
              The match
            </p>
            <h2 className="k-h2" data-lines>
              <Lines lines={["Your kind, ranked by a", <><em>Kindred Score</em> built for you</>]} />
            </h2>
            <p className="k-lead" data-fade>
              Three columns: creators in your exact niche, in your category, and trending right now. Each with the reels
              they already made, real numbers and past brand deals. Only real fits, never filler.
            </p>
          </div>
        </section>

        {/* 5 · reach out */}
        <section className="k-ch" id="reach" data-ch="5">
          <div className="k-card is-left is-low">
            <p className="k-kicker" data-fade>
              Outreach, on its own
            </p>
            <h2 className="k-h2" data-lines>
              <Lines lines={["Write your offer once.", <><em>Kindred reaches</em> every creator</>]} />
            </h2>
            <p className="k-lead" data-fade>
              On email, WhatsApp or Instagram DM. Each message is personal and links to the creator’s own reel that fits
              your product, a follow-up goes out on its own, and every creator can opt out in one click.
            </p>
            <ul className="k-channels" data-fade aria-label="Ways Kindred reaches creators">
              <li>Email</li>
              <li>WhatsApp</li>
              <li>Instagram DM</li>
            </ul>
          </div>
        </section>

        {/* 6 · creators */}
        <section className="k-ch" id="creators" data-ch="6">
          <div className="k-card is-right">
            <p className="k-kicker" data-fade>
              For creators
            </p>
            <h2 className="k-h2" data-lines>
              <Lines lines={["Get found by brands", <>that <em>fit you</em></>]} />
            </h2>
            <p className="k-lead" data-fade>
              Small creators deserve brand deals too. Log in with Instagram to get verified, choose how brands reach you,
              and say if you’re open to barter.
            </p>
            <ol className="k-rules" data-fade>
              {[
                ["Based in India", "for Indian brands and buyers"],
                ["5K to 100K followers", "growing, not celebrities"],
                ["A reel in the last 45 days", "active today"],
                ["A real creator account", "not a shop or repost page"],
              ].map(([a, b]) => (
                <li key={a}>
                  <b>{a}</b>
                  <small>{b}</small>
                </li>
              ))}
            </ol>
            <div className="k-ctas" data-fade>
              <a href="/creators" className="k-pill">
                Creator login <span aria-hidden>→</span>
              </a>
              <a href="/add-creator" className="k-ghost">
                Add a creator
              </a>
            </div>
          </div>
        </section>

        {/* 7 · begin */}
        <section className="k-ch k-ch-end" data-ch="7">
          <div className="k-card is-center">
            <p className="k-kicker" data-fade>
              Your next collab starts here
            </p>
            <h2 className="k-hfinal" data-lines>
              <Lines lines={[<>Find your <em>kind</em></>]} />
            </h2>
            <div className="k-ctas is-center" data-fade>
              <AccessMenu className="k-pill k-pill-lg" align="start" />
            </div>
          </div>
        </section>
      </main>

      {/* ---------- questions (solid page, after the story) ---------- */}
      <section className="k-faq" id="faq" aria-labelledby="faq-h">
        <div className="k-faq-in">
          <div>
            <p className="k-kicker">Questions</p>
            <h2 className="k-h2" id="faq-h">
              Good to <em>know</em>
            </h2>
            <div className="k-tools">
              <Link href="/check">
                <b>Check any creator</b>
                <small>Paste a handle: audience health, numbers, past collabs</small>
                <i aria-hidden>→</i>
              </Link>
              <Link href="/add-creator">
                <b>Add a creator</b>
                <small>Know someone who belongs here? Kindred checks their reels</small>
                <i aria-hidden>→</i>
              </Link>
            </div>
          </div>
          <div className="k-qs">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <span aria-hidden />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* the end: the whole screen in Umber, the name in gold; the page stops here (the user, 2026-12-12) */}
      <footer className="k-foot">
        <p className="k-foot-word" aria-hidden>
          Kindred
        </p>
        <div className="k-foot-row">
          <p>
            Made for India’s growing brands and creators. Creator data comes from public Instagram profiles; audience is
            estimated unless a creator shares it.
          </p>
          <nav aria-label="Footer">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/data-deletion">Delete your data</a>
            <a href="/pitch">Pitch</a>
          </nav>
        </div>
      </footer>

      <div className="k-progress" aria-hidden>
        <span />
      </div>
    </div>
  );
}
