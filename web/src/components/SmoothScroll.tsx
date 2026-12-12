"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/** Smooth (Lenis) scrolling on every page (2026-12-12), with the same feel as the home page.
 *  - The home page ("/") runs its own Lenis inside landing/motion.ts (tied to GSAP), so it is skipped here.
 *  - Anything that scrolls on its own (chat messages, the chat sidebar, admin tables, a textarea, a modal's body)
 *    keeps its normal scrolling: Lenis lets the wheel through when it starts inside such an element.
 *  - While a pop-up locks the page (overflow: hidden on <html> or <body>), Lenis lets go, so the page behind stays put.
 *  - Off for people who ask for reduced motion. A fresh instance per page, so a scroll still gliding never
 *    carries over into the next page. */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const scrollsOnItsOwn = (el: HTMLElement) => {
      if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
      if (el === document.body || el === document.documentElement) return false;
      const oy = getComputedStyle(el).overflowY;
      return (oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1;
    };
    const pageLocked = () =>
      getComputedStyle(document.documentElement).overflow === "hidden" || getComputedStyle(document.body).overflow === "hidden";

    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.2,
      prevent: scrollsOnItsOwn,
      virtualScroll: () => !pageLocked(),
    });
    let frame = requestAnimationFrame(function tick(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, [pathname]);

  return null;
}
