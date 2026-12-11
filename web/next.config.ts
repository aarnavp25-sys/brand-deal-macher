import type { NextConfig } from "next";

// Supabase project origin, used by the Content Security Policy (profile photos come from its Storage,
// the Google sign-in starts there).
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const dev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  // Next.js injects small inline bootstrap scripts; dev mode also needs eval for fast refresh.
  // 'wasm-unsafe-eval' = WebAssembly only (the home gate's MeshoptDecoder unpacks the model with it); JS eval stays off
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // lh3.googleusercontent.com = the brand's Google profile photo; Instagram's CDN = a signed-in creator's own photo;
  // images.unsplash.com = the search-loading photo tunnel (Unsplash requires hotlinking)
  `img-src 'self' data: blob: ${supabase} https://lh3.googleusercontent.com https://*.cdninstagram.com https://*.fbcdn.net https://images.unsplash.com`,
  "font-src 'self'",
  // blob: = the home gate's 3D model (GLTFLoader reads the textures inside the .glb through blob: URLs it makes itself)
  `connect-src 'self' blob: ${supabase}${dev ? " ws:" : ""}`,
  `form-action 'self' ${supabase}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

// The pitch deck (/pitch, a static page in public/) loads its fonts from Google Fonts; only that page may.
const pitchCsp = csp
  .replace("style-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com")
  .replace("font-src 'self'", "font-src 'self' https://fonts.gstatic.com");

const nextConfig: NextConfig = {
  // A second local server (tests on :3100) needs its own build folder, or two dev servers rebuild each other in a loop.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Docker / Vultr build (web/Dockerfile sets NEXT_OUTPUT=standalone): a self-contained server.js with only the
  // node_modules it needs. Vercel builds leave this unset and stay as before.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // every path except the pitch deck (two CSP headers would both apply, so the deck is excluded here)
        source: "/:path((?!pitch(?:\\.html)?$).*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // microphone=(self): voice typing in the chat (browser speech recognition, Chat.tsx); still blocked for any embedded page
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      ...["/pitch", "/pitch.html"].map((source) => ({
        source,
        headers: [
          { key: "Content-Security-Policy", value: pitchCsp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      })),
    ];
  },
  // the pitch deck at a clean address
  async rewrites() {
    return [{ source: "/pitch", destination: "/pitch.html" }];
  },
};

export default nextConfig;
