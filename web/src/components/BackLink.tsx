"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/*
  "← Back" for pages a signed-out visitor sees (user, 2026-12-09: "jab tak mai sign nhii hu kahi pe bhi toh back jaane
  ka ek option ho"). It goes to the previous page only when that page was on Kindred; a visitor who arrived from
  outside (Google, a shared link) goes to `fallback` instead, so Back never throws them off the site.
  `inApp` lives for one page load; NavTracker (root layout) sets it on a same-site referrer or any in-app navigation.
*/
let inApp = false;

export function NavTracker() {
  const path = usePathname();
  const first = useRef<string | null>(null);
  useEffect(() => {
    try {
      if (document.referrer && new URL(document.referrer).origin === window.location.origin) inApp = true;
    } catch {}
  }, []);
  useEffect(() => {
    if (first.current === null) first.current = path;
    else if (path !== first.current) inApp = true;
  }, [path]);
  return null;
}

export function BackLink({ fallback = "/", className = "" }: { fallback?: string; className?: string }) {
  const router = useRouter();
  return (
    <a
      href={fallback}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab: plain link to fallback
        e.preventDefault();
        if (inApp && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className={`inline-flex items-center gap-1.5 text-[15px] text-muted transition-colors hover:text-ink ${className}`}
    >
      <span aria-hidden>←</span> Back
    </a>
  );
}
