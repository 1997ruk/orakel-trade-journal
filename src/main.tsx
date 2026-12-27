import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import { rememberPlayApp } from "./lib/playApp";
import "./index.css";

// PWA: prevent service worker registration in iframe/preview
const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
})();

const isPreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com");

if (isPreviewHost || isInIframe) {
  navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
}

// Pages are loaded on demand: after an update, a file of the previous version may be gone.
// Load the current version instead, without looping if that does not help.
window.addEventListener("vite:preloadError", () => {
  const lastReload = Number(sessionStorage.getItem("orakel:preload-reload"));
  if (!navigator.onLine || Date.now() - lastReload < 30_000) return;
  sessionStorage.setItem("orakel:preload-reload", String(Date.now()));
  window.location.reload();
});

// Older versions cached API responses, which could bring back outdated or signed-out data
if ("caches" in window) void caches.delete("supabase-api-cache");

rememberPlayApp();

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);
