import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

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
        // Optional parts of jsPDF that the export does not use, and the image for social networks
        globIgnores: ["og-image.png", "**/html2canvas*", "**/purify*", "**/index.es-*"],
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
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
}));
