const SHELL_CACHE = "edutrackx-shell-v1";
const RUNTIME_CACHE = "edutrackx-runtime-v1";
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [
  "/",
  "/index.html",
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/pwa-icon-192.svg",
  "/pwa-icon-512.svg",
  "/pwa-maskable.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => ![SHELL_CACHE, RUNTIME_CACHE].includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const requestUrl = new URL(event.request.url);
  const isSameOrigin = requestUrl.origin === self.location.origin;
  const isAppAsset = ["style", "script", "image", "font"].includes(event.request.destination);

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const cloned = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, cloned));
          return response;
        })
        .catch(async () => {
          const cachedPage =
            (await caches.match(event.request)) ||
            (await caches.match("/")) ||
            (await caches.match(OFFLINE_URL));
          return cachedPage;
        })
    );
    return;
  }

  if (!isSameOrigin || requestUrl.pathname.startsWith("/api/")) {
    return;
  }

  if (isAppAsset || requestUrl.pathname.endsWith(".webmanifest")) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const networkFetch = fetch(event.request)
          .then((response) => {
            const cloned = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, cloned));
            return response;
          })
          .catch(() => cachedResponse);

        return cachedResponse || networkFetch;
      })
    );
  }
});
