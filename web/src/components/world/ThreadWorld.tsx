"use client";
import { useEffect, useRef } from "react";
import { createScene } from "../landing/scene";

/**
 * The home page's world (848 threads in Ivory mist, the Kesar thread, the Neel "read") as a backdrop for the other
 * pages, so every page is one place in the same world (redesign 2026-12-11, user: "jaise tune landing page banaya tha
 * ... ye saari same cheezein abhi dashboard ke liye ... For Creators ... creator ka dashboard").
 *   chapter  where in the world the page stands (0 forest edge · 2.35 the Neel read · 4 the clearing · 6 the creators)
 *   veil     0..1 a calm layer over the world so dense pages stay easy to read
 *   tone     colour of that layer (ivory or neel)
 *   contained  fill the parent box instead of the whole window
 * The world clears out of the mist when the page opens and leans a little toward the pointer. Reduced motion: still.
 */
export function ThreadWorld({
  chapter,
  veil = 0,
  tone = "ivory",
  contained = false,
}: {
  chapter: number;
  veil?: number;
  tone?: "ivory" | "neel";
  contained?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
    let scene: ReturnType<typeof createScene> = null;
    try {
      scene = createScene(el, { reduced, mobile });
    } catch {
      scene = null;
    }
    if (!scene) return;
    const s = scene;
    s.jump(chapter);
    s.setEmerge(reduced ? 1 : 0);

    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!reduced) {
        const e = Math.min(1, (now - t0) / 1600);
        s.setEmerge(1 - Math.pow(1 - e, 3));
      }
      s.tick(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onMove = (e: PointerEvent) => s.nudge((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    window.addEventListener("pointermove", onMove, { passive: true });
    const onVis = () => s.setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      ro.disconnect();
      s.dispose();
    };
  }, [chapter]);

  const layer = tone === "neel" ? `rgb(51 47 34 / ${veil})` : `rgb(225 217 209 / ${veil})`;
  return (
    <div className={`world-on pointer-events-none ${contained ? "absolute" : "fixed"} inset-0 ${contained ? "z-0" : "-z-10"} overflow-hidden bg-bg`} aria-hidden>
      <canvas ref={canvas} className="block h-full w-full" />
      {veil > 0 && <div className="absolute inset-0" style={{ background: layer }} />}
      <div className="world-grain" />
    </div>
  );
}
