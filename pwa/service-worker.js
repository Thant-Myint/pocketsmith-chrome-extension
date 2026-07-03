// Caches the app shell only. Requests to api.pocketsmith.com are cross-origin
// and are never intercepted here, so account/budget data is always fetched
// fresh and never stored in this cache.
const CACHE_NAME = "pocketsmith-pwa-v1";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./storage.js",
  "./settings.html",
  "./settings.css",
  "./settings.js",
  "./manifest.webmanifest",
  "../account-utils.js",
  "../budget-utils.js",
  "../currency-utils.js",
  "../icons/icon16.png",
  "../icons/icon48.png",
  "../icons/icon128.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for the app shell only.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
