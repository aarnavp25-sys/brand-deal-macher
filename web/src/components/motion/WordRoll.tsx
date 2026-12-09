"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/*
  "Word roll" (text animation 21, picked 2026-12-09): one word in a sentence keeps rolling to the next, like a slot
  machine, in Persimmon. The box also eases to each word's width, so short words leave no gap in the sentence.
  Runs only while on screen. Reduced motion: the first word stays.
*/
export function WordRoll({ words, className = "" }: { words: string[]; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const b = box.current, t = track.current;
    if (!b || !t || words.length < 2) return;
    const items = [...t.children] as HTMLElement[];
    const widths = () => items.map((el) => el.offsetWidth); // ignores transforms on parents
    let w = widths();
    gsap.set(b, { width: w[0] });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const n = words.length;
    const tl = gsap.timeline({ repeat: -1, paused: true });
    for (let i = 1; i <= n; i++) {
      tl.to(t, { yPercent: (-100 / (n + 1)) * i, duration: 0.7, ease: "expo.inOut" }, "+=1.6").to(
        b,
        { width: () => w[i % n], duration: 0.7, ease: "expo.inOut" },
        "<",
      );
    }
    tl.set(t, { yPercent: 0 });
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.play() : tl.pause()));
    io.observe(b);
    const ro = new ResizeObserver(() => {
      w = widths();
    });
    ro.observe(t);
    return () => {
      io.disconnect();
      ro.disconnect();
      tl.kill();
    };
  }, [words]);
  return (
    <span ref={box} className={`word-roll ${className}`} aria-label={words[0]}>
      <span ref={track} className="word-roll-track" aria-hidden>
        {[...words, words[0]].map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </span>
    </span>
  );
}
