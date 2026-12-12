import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono, Stardos_Stencil, Instrument_Serif, Reenie_Beanie, Bodoni_Moda, Instrument_Sans, Bellefair, Cormorant_Garamond, Manrope, Noto_Serif_Display } from "next/font/google";
import "./globals.css";
import { NavTracker } from "@/components/BackLink";
import { SmoothScroll } from "@/components/SmoothScroll";

// Kindred type system (2026-12-01, from the landing page): Archivo body, Stardos Stencil display,
// JetBrains Mono labels and numbers, Instrument Serif accents, Reenie Beanie handwritten notes.
// next/font serves every file from this site, so the Content Security Policy stays font-src 'self'.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jbmono", display: "swap" });
const stencil = Stardos_Stencil({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-stencil", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-kserif", display: "swap" });
const hand = Reenie_Beanie({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });
// Redesign 2026-12-11 (home page first): Bodoni Moda display, Instrument Sans text.
const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-bodoni", display: "swap" });
const isans = Instrument_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-isans", display: "swap" });
// Home page "Symphony" (2026-12-11, made after unseen's Symphony of Vines): Bellefair caps, Cormorant italic, Manrope.
const bellefair = Bellefair({ subsets: ["latin"], weight: "400", variable: "--font-bellefair", display: "swap" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["italic"], variable: "--font-cormorant", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
// Home gate (2026-12-12): the closest free face to the reference's licensed Palace, used condensed (wdth 75-80).
const notoDisplay = Noto_Serif_Display({ subsets: ["latin"], style: ["normal", "italic"], axes: ["wdth"], variable: "--font-noto-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Kindred: find Instagram creators for your brand", template: "%s | Kindred" },
  description:
    "Kindred helps India's growing brands find active Instagram creators with 5K to 100K followers whose content and audience fit what they sell.",
};

// One committed light look (Ash since 2026-12-12), no dark theme (user, 2026-12-01).
export const viewport: Viewport = { themeColor: "#E1D9D1", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${mono.variable} ${stencil.variable} ${serif.variable} ${hand.variable} ${bodoni.variable} ${isans.variable} ${bellefair.variable} ${cormorant.variable} ${manrope.variable} ${notoDisplay.variable} antialiased`}
    >
      <body className="min-h-[100dvh] bg-bg text-ink">
        <NavTracker />
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
