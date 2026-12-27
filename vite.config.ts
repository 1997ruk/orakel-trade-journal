import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// What the pages of the Android app may load. The site has its own, stricter rules in vercel.json:
// here Capacitor adds inline code of its own on older phones.
const androidContentPolicy = {
  name: "android-content-policy",
  transformIndexHtml: () => [{
    tag: "meta",
    injectTo: "head-prepend" as const,
    attrs: {
      "http-equiv": "Content-Security-Policy",
      content: [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https://*.lovable.cloud https://*.supabase.co",
        "connect-src 'self' https://*.lovable.cloud https://*.supabase.co",
        "frame-src https://www.tradingview-widget.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; "),
    },
  }],
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "android" && androidContentPolicy,
    // The Android app (`--mode android`) already has its files: nothing to install or to cache
    mode !== "android" && VitePWA({
      // A new version waits until UpdatePrompt installs it: taking over right away reloaded the
      // page while the user was typing.
      registerType: "prompt",
      devOptions: {
        enabled: false,
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,jpg,jpeg,woff,woff2}"],
        globIgnores: ["og-image.png"], // for social networks only
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/~oauth/],
        cleanupOutdatedCaches: true,
        // Supabase responses are not cached on purpose: offline data lives in IndexedDB, and
        // the sync would take an outdated list for the current one and drop recent trades.
        offlineGoogleAnalytics: false,
      },
      manifest: {
        name: "Orakel Trading Journal",
        short_name: "Orakel",
        description: "Journal de trading professionnel pour analyser vos performances",
        theme_color: "#121212",
        background_color: "#121212",
        display: "standalone",
        orientation: "any",
        scope: "/",
        start_url: "/",
        // Drawn from scripts/icon.svg. Android crops the "maskable" ones to its own shape.
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Optional parts of jsPDF, to print web pages. The export does not use them: 400 KB less.
      ...Object.fromEntries(["html2canvas", "dompurify", "canvg"].map((name) => [name, path.resolve(__dirname, "./src/lib/unusedModule.ts")])),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
}));
