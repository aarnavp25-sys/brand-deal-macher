"use client";
import { usePathname } from "next/navigation";
import { ThreadWorld } from "./ThreadWorld";

/**
 * The thread world behind the signed-in brand pages, each page at its own place (redesign 2026-12-11). The dashboard
 * draws its own (the Neel read); the chat (/find) fills the window itself, so it gets none. Dense pages sit behind a
 * calm Ivory layer so cards and numbers stay easy to read.
 */
const PLACES: [string, number, number][] = [
  ["/results", 4.05, 0.84], // the clearing: your creators
  ["/check", 2.95, 0.82], // just after the read
  ["/add-creator", 5.9, 0.82], // among the creators
];

export function AppWorld() {
  const path = usePathname() ?? "";
  if (path.startsWith("/dashboard") || path.startsWith("/find")) return null;
  const place = PLACES.find(([p]) => path.startsWith(p));
  return <ThreadWorld key={path.split("/")[1]} chapter={place ? place[1] : 4} veil={place ? place[2] : 0.84} />;
}
