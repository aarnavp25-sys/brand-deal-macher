"use client";
import { useEffect, useRef } from "react";
import { createSilk } from "@/components/motion/silk";

/** The silk background as a React layer (absolute, fills its positioned parent). Runs only while on screen. */
export function SilkBackground({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const silk = createSilk(cv, { reduce });
    if (!silk) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? silk.start() : silk.stop()));
    io.observe(cv);
    return () => {
      io.disconnect();
      silk.destroy();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 block size-full ${className}`} />;
}
