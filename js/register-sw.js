/**
 * register-sw.js — registers the service worker for offline/PWA support.
 * Kept separate so no inline script is required.
 */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch((err) =>
      console.warn("Service worker registration failed:", err.message));
  });
}
