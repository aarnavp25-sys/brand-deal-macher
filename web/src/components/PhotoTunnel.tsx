"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./photo-tunnel.css";

/*
  The search-loading wormhole (user, 2026-12-07: first a "3D Infinite Photo Tunnel", then "bohot hi slow hai attak raha
  hai ... warm hole animation de, lag ho raha hai woh sab hata"). Full screen while the brand's search runs: rings of
  photos come out of a glowing throat, swirl as they come closer, and fly past the viewer, with streaks of light for
  speed. When the results are ready (and it has played at least MIN_MS) it speeds into a warp, Oats light floods in,
  and onFinished() opens the results.

  Why a canvas: the first version used one CSS 3D layer per photo (224 of them); on a Retina Mac the browser had to
  composite all of them every frame and it stuttered. Here everything is drawn on ONE <canvas> in one
  requestAnimationFrame loop: photos are decoded once at a small size, tiles that are too small or off screen are
  skipped, the canvas resolution is capped (devicePixelRatio ≤ 1.5, lower on very large screens), and the loop stops
  when the component unmounts. Photos: Unsplash, hotlinked and credited (lib/tunnel.ts); without photos, Kindred tiles.
*/

export type TunnelPhoto = { id: string; raw: string; color: string; by: string; by_url: string; link: string };

const MIN_MS = 4200; // always plays at least this long, so it never just flashes
const WARP_MS = 950;
const TILES = ["#4a352a", "#5b4031", "#e4643a", "#3a2920", "#b5431d", "#6e5444", "#d9c8ae", "#2c1f18"];
const Z_NEAR = 0.32;
const Z_FAR = 7;

/** "Cotton kurta set" -> "cotton kurta set" inside a sentence; names like "iPhone" or "GST" stay as they are. */
function lowerFirst(t: string): string {
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

function small(raw: string, w: number): string {
  const u = new URL(raw);
  u.searchParams.set("w", String(w));
  u.searchParams.set("q", "60");
  u.searchParams.set("auto", "format");
  return u.toString();
}

type Loaded = { img: HTMLImageElement; ar: number };

export function PhotoTunnel({
  photos,
  product,
  done,
  onFinished,
}: {
  photos: TunnelPhoto[];
  product: string;
  done: boolean;
  onFinished: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const started = useRef(0);
  const finished = useRef(false);
  const warp = useRef(0); // 0 = cruising, then 0 → 1 during the warp
  const images = useRef<Loaded[]>([]);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    started.current = Date.now();
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden"; // the page behind does not scroll
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, []);

  // decode a few dozen photos once, at a small size; tiles use whatever has arrived
  useEffect(() => {
    let cancelled = false;
    const list: Loaded[] = [];
    images.current = list;
    photos.slice(0, 36).forEach((p) => {
      const img = new Image();
      img.decoding = "async";
      img.src = small(p.raw, 280);
      img
        .decode()
        .then(() => {
          if (!cancelled && img.naturalWidth) list.push({ img, ar: img.naturalWidth / img.naturalHeight });
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
      images.current = [];
    };
  }, [photos]);

  // the wormhole: one canvas, one loop
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let vw = 0;
    let vh = 0;
    let dpr = 1;
    let rings = 0;
    let per = 0;
    let focal = 0;
    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      // motion hides softness: a lower backing resolution keeps every frame cheap on Retina screens
      const big = vw * vh > 900_000;
      dpr = Math.min(window.devicePixelRatio || 1, big ? 1 : 1.25);
      cv.width = Math.round(vw * dpr);
      cv.height = Math.round(vh * dpr);
      const phone = vw < 640;
      rings = phone ? 16 : 20;
      per = phone ? 9 : 11;
      focal = Math.min(vw, vh) * (phone ? 0.3 : 0.27);
    };
    resize();
    window.addEventListener("resize", resize);

    // light streaks: fixed angles, each with its own depth phase
    const streaks = Array.from({ length: 46 }, (_, i) => ({ a: (i * 2.399) % (Math.PI * 2), p: (i * 0.618) % 1, hue: i % 5 === 0 }));

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / vw - 0.5;
      pointer.ty = e.clientY / vh - 0.5;
    };
    let boost = 0;
    const onWheel = (e: WheelEvent) => {
      boost = Math.min(2.5, boost + Math.abs(e.deltaY) / 400);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });

    let travel = 0; // how far the camera has gone through the tunnel (0 → 1, loops)
    let spin = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = warp.current;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      boost *= 0.95;
      const speed = reduce ? 0 : 0.045 * (1 + boost + 9 * w * w);
      travel = (travel + dt * speed) % 1;
      spin += reduce ? 0 : dt * (0.16 + pointer.x * 0.25 + 1.2 * w * w);

      const cx = vw / 2 + pointer.x * vw * 0.05;
      const cy = vh / 2 + pointer.y * vh * 0.05;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the dark background and the vignette are CSS (photo-tunnel.css): no full-screen painting per frame
      ctx.clearRect(0, 0, vw, vh);

      // the throat glow, behind everything
      const throat = focal * (0.55 + w * 1.6);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, throat * 2.2);
      g.addColorStop(0, "rgba(255, 228, 205, 0.85)");
      g.addColorStop(0.12, "rgba(244, 150, 100, 0.55)");
      g.addColorStop(0.4, "rgba(228, 100, 58, 0.16)");
      g.addColorStop(1, "rgba(228, 100, 58, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - throat * 2.2, cy - throat * 2.2, throat * 4.4, throat * 4.4);

      // photo rings, far to near
      const pics = images.current;
      const span = Z_FAR - Z_NEAR;
      const dz = span / rings;
      for (let k = 0; k < rings; k++) {
        const p = (k / rings + travel) % 1; // 0 = far end, 1 = at the camera
        const z = Z_FAR - span * p;
        const r = focal / z;
        // near the throat the photos dissolve into the glow, so the centre stays a clean point of light
        const clear = Math.min(1, Math.max(0, (r - focal * 0.3) / (focal * 0.45)));
        if (clear <= 0) continue;
        const radial = (focal * dz) / (z * z); // distance to the next ring on screen
        const tileH = radial * 0.9;
        const tileW = ((2 * Math.PI * r) / per) * 0.9;
        if (tileH < 3) continue;
        // fade in from the throat, fog by depth
        ctx.globalAlpha = clear * clear * Math.min(1, 0.45 + 0.8 * (1 - z / Z_FAR));
        // the swirl: deeper rings are turned further, and everything turns with time
        const twist = spin + z * 0.55 + k * 0.11;
        for (let j = 0; j < per; j++) {
          const a = twist + (j * Math.PI * 2) / per;
          const x = cx + Math.cos(a) * (r + tileH / 2);
          const y = cy + Math.sin(a) * (r + tileH / 2);
          const half = Math.max(tileW, tileH) / 2;
          if (x + half < 0 || x - half > vw || y + half < 0 || y - half > vh) continue;
          const c = Math.cos(a + Math.PI / 2);
          const sn = Math.sin(a + Math.PI / 2);
          ctx.setTransform(dpr * c, dpr * sn, -dpr * sn, dpr * c, x * dpr, y * dpr);
          const pic = pics.length ? pics[(k * 7 + j * 5) % pics.length] : null;
          if (pic) {
            // cover-crop the photo into the tile
            const want = tileW / tileH;
            let sw = pic.img.naturalWidth;
            let sh = pic.img.naturalHeight;
            if (pic.ar > want) sw = sh * want;
            else sh = sw / want;
            ctx.drawImage(pic.img, (pic.img.naturalWidth - sw) / 2, (pic.img.naturalHeight - sh) / 2, sw, sh, -tileW / 2, -tileH / 2, tileW, tileH);
          } else {
            ctx.fillStyle = TILES[(k * 3 + j) % TILES.length];
            ctx.fillRect(-tileW / 2, -tileH / 2, tileW, tileH);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // light streaks rushing past: the sense of speed (longer in the warp)
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const st of streaks) {
        const p = (st.p + travel * 1.6) % 1;
        const z = Z_FAR - span * p;
        const z2 = Math.min(Z_FAR, z + 0.18 + w * 1.4);
        const a = st.a + spin * 0.6 + z * 0.35;
        const r1 = (focal / z) * 0.96;
        const r2 = (focal / z2) * 0.96;
        if (r1 < focal * 0.35) continue;
        const alpha = Math.min(0.5, (1 - z / Z_FAR) * 0.6) * (0.6 + w);
        ctx.strokeStyle = st.hue ? `rgba(228, 100, 58, ${alpha})` : `rgba(236, 227, 210, ${alpha * 0.7})`;
        ctx.lineWidth = Math.max(0.6, 2.2 / z);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";


      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // reduced motion: one still frame, redrawn now and then so photos that arrive late appear
    const still = reduce ? setInterval(() => requestAnimationFrame(frame), 600) : undefined;

    return () => {
      cancelAnimationFrame(raf);
      if (still) clearInterval(still);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  // results ready: wait out MIN_MS, then warp and hand over
  useEffect(() => {
    if (!done || finished.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t0 = 0;
    const wait = setTimeout(
      () => {
        setFinishing(true);
        const ramp = (now: number) => {
          if (!t0) t0 = now;
          warp.current = Math.min(1, (now - t0) / WARP_MS);
          if (warp.current < 1) raf = requestAnimationFrame(ramp);
        };
        if (!reduce) raf = requestAnimationFrame(ramp);
        setTimeout(
          () => {
            finished.current = true;
            onFinished();
          },
          reduce ? 320 : WARP_MS,
        );
      },
      Math.max(0, MIN_MS - (Date.now() - (started.current || Date.now()))),
    );
    return () => {
      clearTimeout(wait);
      cancelAnimationFrame(raf);
    };
  }, [done, onFinished]);

  const credits = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of photos) if (!seen.has(p.by)) seen.set(p.by, p.by_url);
    return [...seen.entries()].slice(0, 8);
  }, [photos]);

  // Rendered into <body>: a parent with a transform (page entrance animations) would otherwise trap position: fixed.
  // The tunnel only ever mounts after a click (never in server rendering), so document exists here.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="tunnel-root" data-finishing={finishing ? "" : undefined} role="status" aria-live="polite">
      <canvas ref={canvas} className="tunnel-canvas" aria-hidden />
      <div className="tunnel-vignette" aria-hidden />
      <div className="tunnel-copy">
        <p className="tunnel-kicker">Kindred</p>
        <p className="display tunnel-headline">Finding creators for your {lowerFirst(product) || "brand"}</p>
        <p className="tunnel-sub">Matching every creator&rsquo;s reels to what you sell</p>
      </div>
      {credits.length > 0 && (
        <p className="tunnel-credit">
          Photos on{" "}
          <a href="https://unsplash.com/?utm_source=kindred&utm_medium=referral" target="_blank" rel="noopener noreferrer">
            Unsplash
          </a>{" "}
          by{" "}
          {credits.map(([name, url], i) => (
            <span key={name}>
              {i > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer">
                {name}
              </a>
            </span>
          ))}
          {photos.length > credits.length && " and others"}
        </p>
      )}
      <div className="tunnel-flash" aria-hidden />
    </div>,
    document.body,
  );
}
