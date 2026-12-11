"use client";
import { useEffect, useRef, useState } from "react";
import { createKindredGate, type KindredGate } from "./scene";
import "./gate.css";

/*
  The home page's first screen (2026-12-12), made step by step with the user after The Symphony of Vines' first screen
  and first shown as kindred-design/gate-3d/scene.html. Layers, back to front: the 3D gate scene (scene.ts), the sun
  rays (a 2D canvas, soft beams from the top right corner, breathing), the words and the button, the loader.

  Only "Enter experience" goes on: the gate itself never opens on a click, a tap or a scroll. Each new try at the gate
  (the pointer coming onto it, or a scroll) after the first makes the button give a small jump to show the way.
  Text layout and sizes read from the reference's stylesheet, about half its size so the words stay left of the gate;
  fonts: Noto Serif Display condensed for their licensed Palace, Bellefair (theirs too), Manrope for Neue Montreal.
*/

const THE = "The";
const GOLD = "Kindred";
const REST = "creators";

// sun rays: angle (deg from straight down, towards the left), width (share of screen width), strength, reach
const BEAMS: [number, number, number, number][] = [
  [36, 0.05, 0.22, 0.68], [41, 0.11, 0.14, 0.68], [47, 0.035, 0.2, 0.68], [52, 0.09, 0.12, 0.68], [58, 0.06, 0.16, 0.72], [31, 0.07, 0.1, 0.68],
  // the shallow ones run on to the title and fall across "The Kindred"
  [61, 0.045, 0.17, 0.96], [64, 0.09, 0.11, 0.96], [67, 0.035, 0.17, 0.96], [70, 0.06, 0.1, 0.9],
];

function drawRays(c: HTMLCanvasElement) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const ox = W * 1.04, oy = -H * 0.08, len = Math.hypot(W, H) * 1.05;
  g.filter = `blur(${Math.round(W * 0.012)}px)`;
  for (const [a, w, k, reach] of BEAMS) {
    const r = (a * Math.PI) / 180, dx = -Math.sin(r), dy = Math.cos(r), nx = dy, ny = -dx;
    const w0 = W * w * 0.35, w1 = W * w * 1.6;
    const grad = g.createLinearGradient(ox, oy, ox + dx * len, oy + dy * len);
    grad.addColorStop(0, `rgba(255, 232, 190, ${k * 1.15})`);
    grad.addColorStop(0.35, `rgba(255, 224, 176, ${k * 0.7})`);
    grad.addColorStop(reach, "rgba(255, 220, 170, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(ox + nx * w0, oy + ny * w0);
    g.lineTo(ox - nx * w0, oy - ny * w0);
    g.lineTo(ox + dx * len - nx * w1, oy + dy * len - ny * w1);
    g.lineTo(ox + dx * len + nx * w1, oy + dy * len + ny * w1);
    g.closePath();
    g.fill();
  }
  g.filter = "none";
  const glow = g.createRadialGradient(ox, oy, 0, ox, oy, W * 0.45);
  glow.addColorStop(0, "rgba(255, 236, 200, .35)");
  glow.addColorStop(1, "rgba(255, 236, 200, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
}

/** Letters that arrive one after another (no blur), each with its delay. */
function Letters({ text, from }: { text: string; from: number }) {
  return (
    <>
      {text.split("").map((ch, i) => (
        <span key={i} className="kg-ch" style={{ ["--d" as string]: `${300 + (from + i) * 55}ms` }}>
          {ch}
        </span>
      ))}
    </>
  );
}

export function GateIntro({ opening, onEnter }: { opening: boolean; onEnter: () => void }) {
  const gl = useRef<HTMLCanvasElement>(null);
  const rays = useRef<HTMLCanvasElement>(null);
  const gold = useRef<HTMLSpanElement>(null);
  const enterBtn = useRef<HTMLButtonElement>(null);
  const scene = useRef<KindredGate | null>(null);
  const [ready, setReady] = useState(false);

  // the scene, the rays, and the tries at the gate
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tries = 0, lastNudge = 0;
    const nudge = () => {
      tries++;
      const now = performance.now();
      const b = enterBtn.current;
      if (tries < 2 || reduced || !b || now - lastNudge < 1200) return;
      lastNudge = now;
      b.classList.remove("is-nudge");
      void b.offsetWidth;
      b.classList.add("is-nudge");
    };
    if (gl.current) {
      scene.current = createKindredGate(gl.current, { reduced, onReady: () => setReady(true), onTry: nudge });
      if (!scene.current) setReady(true);
    }
    const r = rays.current;
    const redraw = () => r && drawRays(r);
    redraw();
    // a scroll is a try too: it never opens the gate
    let wheelAt = 0;
    const onWheel = () => {
      const now = performance.now();
      if (now - wheelAt > 900) nudge();
      wheelAt = now;
    };
    addEventListener("resize", redraw);
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("touchmove", onWheel, { passive: true });
    return () => {
      removeEventListener("resize", redraw);
      removeEventListener("wheel", onWheel);
      removeEventListener("touchmove", onWheel);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!opening) return;
    const at = scene.current?.enter() ?? { x: 0.65, y: 0.6 };
    root.current?.style.setProperty("--lx", `${(at.x * 100).toFixed(1)}%`);
    root.current?.style.setProperty("--ly", `${(at.y * 100).toFixed(1)}%`);
  }, [opening]);

  // KINDRED: each letter carries its slice of one gradient across the whole word
  useEffect(() => {
    const el = gold.current;
    if (!el) return;
    const slice = () => {
      el.style.setProperty("--gw", `${el.offsetWidth}px`);
      el.querySelectorAll<HTMLElement>(".kg-ch").forEach((c) => {
        const x = `${-c.offsetLeft}px 0`;
        c.style.backgroundPosition = `${x}, ${x}, ${x}`;
      });
    };
    document.fonts.ready.then(slice);
    addEventListener("resize", slice);
    return () => removeEventListener("resize", slice);
  }, []);

  const n = THE.length + GOLD.length + REST.length;
  return (
    <div ref={root} className={`kg ${ready ? "is-ready" : ""} ${opening ? "is-opening" : ""}`}>
      <canvas ref={gl} className="kg-gl" role="img" aria-label="The Kindred gate at dusk, trees beside it" />
      <canvas ref={rays} className="kg-rays" aria-hidden />
      <div className="kg-copy" style={{ ["--sub-d" as string]: `${300 + n * 55 + 200}ms` }}>
        <h1 className="kg-title" aria-label="The Kindred creators">
          <span className="kg-the" aria-hidden>
            <Letters text={THE} from={0} />
          </span>
          <span className="kg-caps" aria-hidden>
            <span ref={gold} className="kg-gold">
              <Letters text={GOLD} from={THE.length} />
            </span>
            <br />
            <Letters text={REST} from={THE.length + GOLD.length} />
          </span>
        </h1>
        <p className="kg-sub">Explore who makes what you sell and meet the creators who are your kind.</p>
        <button
          ref={enterBtn}
          type="button"
          className="kg-enter"
          onClick={onEnter}
          onAnimationEnd={(e) => e.animationName === "kg-nudge" && e.currentTarget.classList.remove("is-nudge")}
        >
          Enter experience
        </button>
      </div>
      {/* the light from the doorway, filling the screen as the camera walks into it; it ends as the thread world's mist */}
      <div className="kg-light" aria-hidden />
      <div className="kg-loader" aria-hidden>
        <span>Kindred</span>
        <svg viewBox="0 0 220 20" width="220" height="20">
          <path d="M2 12 C40 4 70 18 110 10 S180 4 218 12" fill="none" stroke="#9C6E49" strokeWidth="1" pathLength={1} />
        </svg>
      </div>
    </div>
  );
}
