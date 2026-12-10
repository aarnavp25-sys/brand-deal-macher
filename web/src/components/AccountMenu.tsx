"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/Avatar";

/**
 * The account button in the header: Google photo, name, email and Sign out.
 * Closes on a click outside, on Escape and when the page changes (a plain <details> stayed open; user, 2026-11-27).
 */
/** `up` + `showName`: the chat sidebar's bottom row (avatar and name; the menu opens upward). */
export function AccountMenu({ name, email, avatar, up = false, showName = false }: { name: string; email: string; avatar: string | null; up?: boolean; showName?: boolean }) {
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Account"
        aria-expanded={open}
        aria-haspopup="true"
        className={showName ? "flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/8" : "flex items-center rounded-full p-0.5"}
      >
        <Avatar src={avatar} name={name || email} size={showName ? 32 : 36} />
        {showName && <span className="min-w-0 truncate text-[15px] font-semibold">{name || email}</span>}
      </button>
      {open && (
        <div className={`card menu-pop absolute w-60 p-3 text-sm text-ink ${up ? "bottom-full left-0 mb-2" : "right-0 mt-2"}`}>
          <p className="truncate font-semibold">{name}</p>
          <p className="truncate text-muted">{email}</p>
          <form action="/auth/signout" method="post" className="mt-3">
            <button className="btn btn-ghost h-9 w-full text-sm">Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
