import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono, Stardos_Stencil, Instrument_Serif, Reenie_Beanie } from "next/font/google";
import "./globals.css";
import { NavTracker } from "@/components/BackLink";

// Kindred type system (2026-12-01, from the landing page): Archivo body, Stardos Stencil display,
// JetBrains Mono labels and numbers, Instrument Serif accents, Reenie Beanie handwritten notes.
// next/font serves every file from this site, so the Content Security Policy stays font-src 'self'.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jbmono", display: "swap" });
const stencil = Stardos_Stencil({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-stencil", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-kserif", display: "swap" });
const hand = Reenie_Beanie({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Kindred: find Instagram creators for your brand", template: "%s | Kindred" },
  description:
    "Kindred helps India's growing brands find active Instagram creators with 5K to 100K followers whose content and audience fit what they sell.",
};

// One committed light look (Oats), no dark theme (user, 2026-12-01).
export const viewport: Viewport = { themeColor: "#ECE3D2", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${mono.variable} ${stencil.variable} ${serif.variable} ${hand.variable} antialiased`}
    >
      <body className="min-h-[100dvh] bg-bg text-ink">
        <NavTracker />
        {children}
      </body>
    </html>
  );
}
