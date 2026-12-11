"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** The dashboard's "What are we selling today?" box (redesign 2026-12-09). What the brand types here is carried into
 *  the new chat's first answer box (sessionStorage, read once by Chat), where they can still edit it before Send. */
export const FIRST_ANSWER_KEY = "kindred-first-answer";

export function DashboardAsk() {
  const router = useRouter();
  const [text, setText] = useState("");
  const go = () => {
    const t = text.trim().slice(0, 1500);
    try {
      if (t) sessionStorage.setItem(FIRST_ANSWER_KEY, t);
    } catch {}
    router.push("/find");
  };
  return (
    <form
      className="mt-7 flex h-16 max-w-2xl items-center gap-3 rounded-[20px] bg-[#EEE9E3] pl-5 pr-2 text-[#332F22] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label htmlFor="dash-ask" className="sr-only">
        Tell Kindred about your brand
      </label>
      <input
        id="dash-ask"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1500}
        placeholder="Tell Kindred about your brand…"
        className="min-w-0 flex-1 bg-transparent text-[17px] placeholder:text-[#7A7263] focus:outline-none"
      />
      <button type="submit" className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-lg font-extrabold text-accent-ink transition-transform hover:scale-105 active:scale-95" aria-label="Start the search">
        →
      </button>
    </form>
  );
}
