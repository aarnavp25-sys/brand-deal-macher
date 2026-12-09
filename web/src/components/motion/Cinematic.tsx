"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/*
  The "Cinematic" title entrance picked on 2026-12-09 (demo 10): the text starts huge, blurred and wide-spaced, then
  settles into place. The text is hidden by CSS (.cine) from the first paint, so the finished title never flashes
  before the animation; a CSS fallback shows it after 2.5 s if scripts never run. Reduced motion: shown at once.
*/
export function Cinematic({ children, className = "", delay = 0, as: Tag = "h1" }: { children: React.ReactNode; className?: string; delay?: number; as?: "h1" | "h2" | "p" }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(el, { opacity: 1 });
      return;
    }
    const tw = gsap.fromTo(
      el,
      { scale: 1.6, letterSpacing: "0.3em", filter: "blur(16px)", opacity: 0 },
      { scale: 1, letterSpacing: "normal", filter: "blur(0px)", opacity: 1, duration: 2, delay, ease: "expo.out", transformOrigin: "0% 50%", clearProps: "filter,letterSpacing,transform" },
    );
    return () => {
      tw.kill();
    };
  }, [delay]);
  return (
    <Tag ref={ref} className={`cine ${className}`}>
      {children}
    </Tag>
  );
}
