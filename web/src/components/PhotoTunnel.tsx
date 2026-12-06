"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./photo-tunnel.css";

/*
  The search-loading photo tunnel (user, 2026-12-07: "3D Infinite Photo Tunnel ... jab ai search kar raha ho tab hona
  chaiye"). Full screen while the brand's search runs: concentric rings of photos on the wall of a cylinder, coming
  towards the viewer and turning at slightly different speeds (a spiral), the far end lost in a dark core with a
  Persimmon glow. Mouse tilts and turns it a little, the wheel nudges the depth; it keeps moving on its own. When the
  results are ready (and it has played at least MIN_MS), it speeds into a warp, Oats light floods in, and onFinished()
  opens the results.

  Built with CSS 3D transforms (no new library): the rings and their turn are CSS animations, which run on the
  compositor and stay smooth while the page is busy; one requestAnimationFrame loop only eases the pointer tilt.
  Photos: Unsplash, hotlinked and credited (lib/tunnel.ts). Without photos the panels are Kindred-coloured tiles.
*/

/** "Cotton kurta set" -> "cotton kurta set" inside a sentence; names like "iPhone" or "GST" stay as they are. */
function lowerFirst(t: string): string {
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

export type TunnelPhoto = { id: string; raw: string; color: string; by: string; by_url: string; link: string };

const MIN_MS = 4200; // the tunnel always plays at least this long, so it never just flashes
const WARP_MS = 900;
const TILES = ["#4a352a", "#5b4031", "#e4643a", "#3a2920", "#b5431d", "#6e5444", "#d9c8ae", "#2c1f18"];

type Geo = { rings: number; per: number; p: number; r: number; zFar: number; zNear: number; w: number; h: number; core: number; t: number };

/** Tunnel size from the screen: fewer, smaller panels on phones. */
function geometry(vw: number, vh: number): Geo {
  const small = vw < 640;
  const rings = small ? 12 : 16;
  const per = small ? 10 : 14;
  const p = small ? 640 : 900;
  const r = Math.round(Math.max(vw, vh) * (small ? 0.5 : 0.48));
  const zFar = small ? -5200 : -7200;
  const zNear = Math.round(p * 0.32);
  const gap = small ? 6 : 9;
  const depth = (zNear - zFar) / rings;
  return {
    rings,
    per,
    p,
    r,
    zFar,
    zNear,
    w: Math.round((2 * Math.PI * r) / per - gap),
    h: Math.round(depth - gap),
    core: Math.round(Math.min(vw, vh) * (small ? 0.2 : 0.13)),
    t: small ? 40 : 52,
  };
}

/** Same photo never next to itself: a spread-out walk through the list. */
function photoFor(ring: number, panel: number, n: number): number {
  return (ring * 5 + panel * 7 + ((ring * 13) % 3)) % n;
}

function src(raw: string, w: number, h: number): string {
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const u = new URL(raw);
  u.searchParams.set("w", String(Math.round(w * dpr * 0.75)));
  u.searchParams.set("h", String(Math.round(h * dpr * 0.75)));
  u.searchParams.set("fit", "crop");
  u.searchParams.set("crop", "entropy");
  u.searchParams.set("q", "62");
  u.searchParams.set("auto", "format");
  return u.toString();
}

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
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const started = useRef(0);
  const finished = useRef(false);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [finishing, setFinishing] = useState(false);

  // size from the screen; again after a resize (the rings restart, which a resize hides anyway)
  useEffect(() => {
    started.current = Date.now();
    const set = () => setGeo(geometry(window.innerWidth, window.innerHeight));
    set();
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(set, 180);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // the page behind does not scroll while the tunnel is up
  useEffect(() => {
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, []);

  // pointer tilt + wheel depth, eased in one rAF loop; also the dive in at the start
  useEffect(() => {
    const el = world.current;
    if (!el || !geo) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: 0, y: 0, z: 0 };
    const cur = { x: 0, y: 0, z: reduce ? 0 : -900 }; // starts further back: the camera glides in
    const onMove = (e: PointerEvent) => {
      target.x = e.clientX / window.innerWidth - 0.5;
      target.y = e.clientY / window.innerHeight - 0.5;
    };
    const depth = (geo.zNear - geo.zFar) / geo.rings;
    const onWheel = (e: WheelEvent) => {
      target.z = Math.max(-depth * 0.9, Math.min(depth * 0.9, target.z - e.deltaY * 0.8));
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    let raf = 0;
    const tick = () => {
      if (!reduce) {
        cur.x += (target.x - cur.x) * 0.05;
        cur.y += (target.y - cur.y) * 0.05;
        cur.z += (target.z - cur.z) * 0.06;
        target.z *= 0.95; // a wheel nudge drifts back
      }
      // tilt up to ~7°, and a small extra turn that follows the pointer
      el.style.transform = `translateZ(${cur.z.toFixed(1)}px) rotateX(${(-cur.y * 9).toFixed(2)}deg) rotateY(${(cur.x * 11).toFixed(2)}deg) rotateZ(${(cur.x * 8).toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [geo]);

  // results ready: wait out MIN_MS, then warp (every ring speeds up) and hand over
  useEffect(() => {
    if (!done || finished.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let warpStart = 0;
    const wait = setTimeout(
      () => {
        setFinishing(true);
        const anims = (root.current?.getAnimations({ subtree: true }) ?? []).filter((a) => {
          const name = (a as CSSAnimation).animationName ?? "";
          return name.includes("travel") || name.includes("spin");
        });
        const ramp = (now: number) => {
          if (!warpStart) warpStart = now;
          const k = Math.min(1, (now - warpStart) / WARP_MS);
          // speed (not position) grows with k²: a warp builds up, it does not jump
          anims.forEach((a) => a.updatePlaybackRate(1 + 9 * k * k));
          if (k < 1) raf = requestAnimationFrame(ramp);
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

  const rings = useMemo(() => {
    if (!geo) return [];
    const step = 360 / geo.per;
    return Array.from({ length: geo.rings }, (_, i) => {
      const a0 = i * step * 0.5; // each ring starts half a panel further round: the spiral arms
      const spinS = 64 * (1 + 0.14 * Math.sin(i * 1.7)); // and turns at its own pace
      const z = geo.zFar + ((geo.zNear - geo.zFar) * i) / geo.rings;
      return { i, a0, spinS, z, delay: -(geo.t * i) / geo.rings };
    });
  }, [geo]);

  const credits = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of photos) if (!seen.has(p.by)) seen.set(p.by, p.by_url);
    return [...seen.entries()].slice(0, 8);
  }, [photos]);

  // Rendered into <body>: a parent with a transform (page entrance animations) would otherwise trap position: fixed.
  if (!geo) return null;
  return createPortal(
    <div
      ref={root}
      className="tunnel-root"
      data-finishing={finishing ? "" : undefined}
      role="status"
      aria-live="polite"
      style={
        geo
          ? ({
              "--p": `${geo.p}px`,
              "--zfar": `${geo.zFar}px`,
              "--znear": `${geo.zNear}px`,
              "--t": `${geo.t}s`,
              "--core": `${geo.core}px`,
              "--turn": "360deg",
            } as React.CSSProperties)
          : undefined
      }
    >
      <div className="tunnel-stage" aria-hidden>
        <div ref={world} className="tunnel-world">
          {geo &&
            rings.map((r) => (
              <div
                key={`${geo.rings}-${r.i}`}
                className="tunnel-ring"
                style={{ transform: `translateZ(${r.z}px)`, "--delay": `${r.delay}s` } as React.CSSProperties}
              >
                <div className="tunnel-spin" style={{ transform: `rotate(${r.a0}deg)`, "--a0": `${r.a0}deg`, "--s": `${r.spinS}s` } as React.CSSProperties}>
                  {Array.from({ length: geo.per }, (_, j) => {
                    const photo = photos.length ? photos[photoFor(r.i, j, photos.length)] : null;
                    const color = photo?.color ?? TILES[(r.i * 3 + j) % TILES.length];
                    return (
                      <div
                        key={j}
                        className="tunnel-panel"
                        style={
                          {
                            width: geo.w,
                            height: geo.h,
                            left: -geo.w / 2,
                            top: -geo.h / 2,
                            transform: `rotateZ(${(j * 360) / geo.per}deg) translateY(${geo.r}px) rotateX(90deg)`,
                            "--c": color,
                          } as React.CSSProperties
                        }
                      >
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- hotlinked Unsplash image (their rule), sized by URL
                          <img
                            src={src(photo.raw, geo.w, geo.h)}
                            alt=""
                            decoding="async"
                            draggable={false}
                            onLoad={(e) => e.currentTarget.setAttribute("data-loaded", "")}
                          />
                        ) : (
                          <span className="tunnel-tile" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      </div>
      <div className="tunnel-core" aria-hidden />
      <div className="tunnel-glow" aria-hidden />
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
