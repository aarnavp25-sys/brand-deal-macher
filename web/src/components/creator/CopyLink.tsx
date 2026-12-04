"use client";
import { useState } from "react";

/** Copies this page's address, so a creator can paste it into a private window (see /creators "Facebook asks for…"). */
export function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost h-9 px-4 text-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}/creators`);
          setDone(true);
          setTimeout(() => setDone(false), 2500);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? "Link copied ✓" : "Copy link"}
    </button>
  );
}
