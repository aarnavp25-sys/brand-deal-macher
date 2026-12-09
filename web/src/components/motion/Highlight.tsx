"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/*
  "Highlighter" (text animation 26, picked 2026-12-09): a Persimmon marker sweeps behind a word when it comes into
  view. CSS draws the marker (.mark-hl::before, scaled by --s); GSAP only moves --s from 0 to 1. Reduced motion: the
  marker is simply there.
*/
export function Highlight({ children, delay = 0.3 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--s", "1");
      return;
    }
    let tw: gsap.core.Tween | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        tw = gsap.fromTo(el, { "--s": 0 }, { "--s": 1, duration: 0.8, delay, ease: "power3.inOut" });
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      tw?.kill();
    };
  }, [delay]);
  return (
    <span ref={ref} className="mark-hl">
      {children}
    </span>
  );
}
