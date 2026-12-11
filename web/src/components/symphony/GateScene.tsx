"use client";
import { useEffect, useRef, useState } from "react";
import { createGate3D, type Gate3D } from "./gate3d";

/*
  The gate (home "Symphony"), rebuilt as a layered scene to match the first screen of unseen's The Symphony of
  Vines, as the user asked ("exact waise ke waise"; sizes measured from their page at 1440x900, motion from the
  user's screen recording). Free photos only (Unsplash licence, credits in public/symphony/CREDIT.txt):
    sky.jpg   golden haze, the low sun and a line of trees (also cut into a separate trees layer)
    wall.jpg  real stone and brick, cut to a gatehouse wall with a curved top, a pier and a ball finial, with the
              arch left open
    gate.jpg  an ornate iron gate; its two leaves are cut out in the browser (only the dark iron is kept)
  Everything lives on one 1440x900 stage scaled to cover the window. Each layer drifts by its own depth with the
  mouse; the trees sway a little; the sun's rays breathe; the gate stands slightly open after the intro and opens
  fully on "Enter experience", when the camera passes through it.
*/

// gate leaves in gate.jpg, as fractions of its width and height
const LEAVES = [
  { side: "l", x: 0.29, y: 0.3, w: 0.21, h: 0.7 },
  { side: "r", x: 0.5, y: 0.3, w: 0.21, h: 0.7 },
] as const;

const TITLE_THE = "The";
const TITLE_CAPS = ["Kindred", "creators"]; // two lines of 7 and 8 letters, as the reference's "Symphony / of Vines"

/** Keep only the dark parts of an image region (iron, tree silhouettes); the bright sky becomes clear. */
function keyDark(img: HTMLImageElement, c: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }, cut: number, soft: number, maxW: number) {
  const sx = r.x * img.naturalWidth, sy = r.y * img.naturalHeight, sw = r.w * img.naturalWidth, sh = r.h * img.naturalHeight;
  const k = Math.min(1, maxW / sw);
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return;
  x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const lum = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
    p[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (cut - lum) / soft)));
  }
  x.putImageData(d, 0, 0);
}

export function GateScene({ opening, onEnter }: { opening: boolean; onEnter: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"load" | "photo" | "title" | "ready">("load");

  const gl = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Gate3D | null>(null);
  // cut the iron out of the gate photo and the trees out of the sky photo, then build the 3D gatehouse
  useEffect(() => {
    let alive = true;
    const load = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    Promise.all([load("/symphony/gate.jpg"), load("/symphony/sky.jpg")]).then(([gate, sky]) => {
      if (!alive || !gl.current) return;
      const leaves = LEAVES.map((L) => { const c = document.createElement("canvas"); keyDark(gate, c, L, 0.62, 0.22, 700); return c; }) as [HTMLCanvasElement, HTMLCanvasElement];
      const trees = document.createElement("canvas");
      keyDark(sky, trees, { x: 0, y: 0, w: 1, h: 1 }, 0.36, 0.16, 1600);
      scene.current = createGate3D(gl.current, {
        reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
        leaves,
        trees,
        onPeek: (v) => root.current?.classList.toggle("is-peek", v),
      });
    });
    return () => {
      alive = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  useEffect(() => {
    if (opening) scene.current?.enter();
  }, [opening]);

  // the opening sequence
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = setTimeout(() => setPhase(reduced ? "ready" : "photo"), reduced ? 0 : 1300);
    if (reduced) return () => clearTimeout(t0);
    const t1 = setTimeout(() => setPhase("title"), 2300);
    const t2 = setTimeout(() => setPhase("ready"), 3500);
    return () => [t0, t1, t2].forEach(clearTimeout);
  }, []);

  // pointer: the photo drifts, the leaves drift more and wobble on a spring, the title blurs under the cursor
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => el.style.setProperty("--s", String(Math.max(innerWidth / 1440, innerHeight / 900)));
    fit();
    addEventListener("resize", fit);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => removeEventListener("resize", fit);
    let tx = 0, ty = 0, x = 0, y = 0, vx = 0, wob = 0, wv = 0, mx = -999, my = -999, smx = -999, smy = -999, raf = 0, last = performance.now();
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
      vx += (nx - tx) * 40;
      tx = nx;
      ty = ny;
      const r = (el.querySelector(".gs-title") ?? el).getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;

      if (smx < -900) {
        smx = mx;
        smy = my;
      }
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      x += (tx - x) * (1 - Math.exp(-dt * 2.6));
      y += (ty - y) * (1 - Math.exp(-dt * 2.6));
      wv += (-wob * 34 - wv * 4.5) * dt + vx * dt * 2.2;
      wob += wv * dt;
      vx *= Math.exp(-dt * 8);
      smx += (mx - smx) * (1 - Math.exp(-dt * 9));
      smy += (my - smy) * (1 - Math.exp(-dt * 9));
      const s = el.style;
      s.setProperty("--px", x.toFixed(4));
      s.setProperty("--py", y.toFixed(4));
      s.setProperty("--wob", wob.toFixed(4));
      s.setProperty("--mx", `${smx.toFixed(1)}px`);
      s.setProperty("--my", `${smy.toFixed(1)}px`);
      raf = requestAnimationFrame(loop);
    };
    addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", fit);
    };
  }, []);

  // letters arrive one after another, left to right
  const letters = (text: string, offset: number) =>
    text.split("").map((ch, i) => (
      <span key={i} className="gs-ch" style={{ animationDelay: `${(offset + i) * 45}ms` }}>
        {ch === " " ? " " : ch}
      </span>
    ));
  const o1 = TITLE_THE.length + 1, o2 = o1 + TITLE_CAPS[0].length + 1;

  return (
    <div ref={root} className={`gs is-${phase} ${opening ? "is-opening" : ""}`}>
      <div className="gs-cam">
        <canvas ref={gl} className="gs-3d" aria-label="An old stone gatehouse at dusk with an iron gate in its arch" role="img" />
        <div className="gs-stage">
          {/* 7 the sun's rays, long and soft, falling across the wall */}
          <div className="gs-l gs-rays" />
          {/* 8 dust in the light */}
          <div className="gs-dust" aria-hidden>
            {Array.from({ length: 34 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 92}%`, animationDelay: `${-((i * 17) % 140) / 10}s`, animationDuration: `${12 + (i % 7)}s` }} />
            ))}
          </div>
        </div>
        <div className="gs-warm" />
      </div>
      <div className="gs-shade" />
      {/* the low sun washes over the title, as on an old photograph */}
      <div className="gs-over" aria-hidden>
        <div className="gs-stage">
          <div className="gs-l gs-sunwash" />
        </div>
      </div>

      <div className="gs-copy">
        <h1 className="gs-title">
          <span className="gs-title-sharp">
            <span className="gs-the">{letters(TITLE_THE, 0)}</span>
            <span className="gs-caps">
              {letters(TITLE_CAPS[0], o1)}
              <br />
              {letters(TITLE_CAPS[1], o2)}
            </span>
          </span>
          <span className="gs-title-blur" aria-hidden>
            <span className="gs-the">{TITLE_THE}</span>
            <span className="gs-caps">
              {TITLE_CAPS[0]}
              <br />
              {TITLE_CAPS[1]}
            </span>
          </span>
        </h1>
        <p className="gs-sub">Explore who makes what you sell and meet the creators who are your kind.</p>
        <button type="button" className="gs-enter" onClick={onEnter}>
          <span>Enter experience</span>
        </button>
      </div>

      <div className="gs-loader" aria-hidden>
        <span>Kindred</span>
        <svg viewBox="0 0 220 20" width="220" height="20">
          <path d="M2 12 C40 4 70 18 110 10 S180 4 218 12" fill="none" stroke="#9C6E49" strokeWidth="1" pathLength={1} />
        </svg>
      </div>

      <a className="gs-credit" href="/creators">
        <small>A creator?</small> Get found
      </a>
    </div>
  );
}
