"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/*
  The "Cinematic" title entrance picked on 2026-12-09 (demo 10): the text starts big and blurred, then settles into
  place. Since 2026-12-11 without the letter-spacing part (it re-laid out the text every frame and stuttered). The text is hidden by CSS (.cine) from the first paint, so the finished title never flashes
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
      { scale: 1.3, filter: "blur(9px)", opacity: 0 },
      { scale: 1, filter: "blur(0px)", opacity: 1, duration: 1.7, delay, ease: "power3.out", transformOrigin: "0% 50%", force3D: true, clearProps: "filter,transform" },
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
