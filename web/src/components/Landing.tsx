// The home page. Since 2026-12-12 it is the Symphony gate (components/symphony/GateScene) in front of the thread world
// (components/landing/), recoloured in the gate's palette, at the user's request: "starting wala gate wala ... enter
// dabayega, uske baad thread wala". The full Symphony chapters (SymphonyLanding) are kept, unused.
"use client";
import { LandingPage } from "./landing/LandingPage";

export function Landing({ gate = true }: { gate?: boolean }) {
  return <LandingPage gate={gate} />;
}
