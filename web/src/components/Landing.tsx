"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { LANDING_MARKUP } from "./landing-markup";
import { initLanding } from "./landing-runtime";
import { createSilk } from "./motion/silk";
import "../app/landing.css";

/**
 * The home page (2026-12-01): the approved immersive landing concept, ported as-is. The markup is our own static
 * copy (no user input), rendered once; the runtime adds the intro, smooth scroll and scroll effects and cleans up
 * after itself when the visitor leaves the page.
 */
export function Landing() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.innerHTML = LANDING_MARKUP; // fresh copy each mount (dev Strict Mode mounts twice)
    const cleanup = initLanding(root, { gsap, ScrollTrigger, Lenis, createSilk });
    return () => {
      cleanup();
      root.innerHTML = "";
    };
  }, []);
  return <div ref={ref} className="kl" dangerouslySetInnerHTML={{ __html: LANDING_MARKUP }} suppressHydrationWarning />;
}
