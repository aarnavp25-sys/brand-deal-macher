"use client";
import { useEffect, useId, useRef, useState } from "react";

/**
 * "Get access" / "Sign in": a small Oats card with For brands (/dashboard) and For creators (/creators).
 * With a mouse it opens on hover (a short grace lets the pointer reach the card); on touch it opens on tap.
 * Closes on an outside click, Escape, or leaving. (Landing redesign 2026-12-11; the user asked for a small card,
 * not a pop-up, that opens without a click.)
 */
export function AccessMenu({
  label = "Get access",
  className = "",
  align = "end",
  arrow = true,
}: {
  label?: string;
  className?: string;
  align?: "start" | "end";
  arrow?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const canHover = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const enter = () => {
    if (!canHover()) return;
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    if (!canHover()) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 200);
  };

  return (
    <div ref={box} className={`lp-access ${align === "start" ? "is-start" : ""}`} onPointerEnter={enter} onPointerLeave={leave}>
      <button
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => (canHover() ? true : !o))}
      >
        {label}
        {arrow && (
          <span className="lp-arrow" aria-hidden>
            →
          </span>
        )}
      </button>
      <div id={id} role="menu" className={`lp-menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <a role="menuitem" href="/dashboard" tabIndex={open ? 0 : -1}>
          <b>For brands</b>
          <small>Find creators who fit</small>
          <i aria-hidden>→</i>
        </a>
        <a role="menuitem" href="/creators" tabIndex={open ? 0 : -1}>
          <b>For creators</b>
          <small>Get found by brands</small>
          <i aria-hidden>→</i>
        </a>
      </div>
    </div>
  );
}
