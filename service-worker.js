/**
 * service-worker.js — offline support for GoalOS.
 * Precaches the app shell, runtime-caches CDN assets, and serves
 * cached content when the network is unavailable.
 */
const VERSION = "goalos-v3";
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;

const PRECACHE = [
  "./", "index.html", "dashboard.html", "goals.html", "assets.html",
  "allocation.html", "reports.html", "settings.html", "about.html", "404.html",
  "manifest.json", "icons/icon.svg", "icons/icon-maskable.svg",
  "css/theme.css", "css/base.css", "css/layout.css", "css/components.css", "css/responsive.css",
  "js/app.js", "js/login.js", "js/storage.js", "js/utils.js", "js/ui.js", "js/theme.js",
  "js/charts.js", "js/dashboard.js", "js/goals.js", "js/assets.js", "js/allocation.js",
  "js/reports.js", "js/settings.js", "js/about.js", "js/register-sw.js",
  "js/cloud.js", "js/cloud-ui.js",
  "data/sample-data.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(PRECACHE).catch(() => Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => null)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** True for CDN / cross-origin GETs we can safely runtime-cache. */
function isRuntimeAsset(url) {
  return /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Navigations: network-first, fall back to cached page then 404.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => { cachePut(SHELL, request, res.clone()); return res; })
        .catch(() => caches.match(request).then((r) => r || caches.match("404.html") || caches.match("index.html")))
    );
    return;
  }

  // CDN assets: stale-while-revalidate.
  if (isRuntimeAsset(url.href)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request).then((res) => { cachePut(RUNTIME, request, res.clone()); return res; }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Same-origin static: cache-first.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((res) => { cachePut(SHELL, request, res.clone()); return res; }).catch(() => cached))
    );
  }
});

/** Store a response in a named cache (ignores opaque errors). */
function cachePut(cacheName, request, response) {
  if (!response || (response.status !== 200 && response.type !== "opaque")) return;
  caches.open(cacheName).then((cache) => cache.put(request, response)).catch(() => {});
}

// Allow the page to trigger an immediate activation.
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
