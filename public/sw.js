/* LabourNet service worker (hand-written; no build plugin).
 * - App shell + static assets: cache-first
 * - Navigations: network-first, falling back to the cached page, then /offline
 * - Maps (tiles.openfreemap.org): style JSON, sprites and glyphs stale-while-revalidate;
 *   vector tiles cache-first with an LRU cap. Photon geocoding is never cached.
 */
const VERSION = "v2";
const MAP_HOST = "tiles.openfreemap.org";
const MAP_STATIC_CACHE = `labournet-map-static-${VERSION}`;
const MAP_TILE_CACHE = `labournet-map-tiles-${VERSION}`;
const MAX_TILES = 300;
const SHELL_CACHE = `labournet-shell-${VERSION}`;
const ASSET_CACHE = `labournet-assets-${VERSION}`;
const PAGE_CACHE = `labournet-pages-${VERSION}`;

const PRECACHE = [
  "/offline",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith("labournet-") &&
                ![SHELL_CACHE, ASSET_CACHE, PAGE_CACHE, MAP_STATIC_CACHE, MAP_TILE_CACHE].includes(k),
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|jpg|jpeg|svg|webp|avif|ico|woff2?)$/.test(url.pathname)
  );
}

/** Stale-while-revalidate: answer from cache immediately, refresh in the background. */
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || refresh;
}

/** Cache-first for immutable-ish map tiles; keep at most MAX_TILES, evicting the oldest. */
async function tileCacheFirst(request) {
  const cache = await caches.open(MAP_TILE_CACHE);
  const hit = await cache.match(request);
  if (hit) {
    // Re-insert so recently used tiles move to the back of the eviction queue.
    cache.put(request, hit.clone());
    return hit;
  }
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    const keys = await cache.keys();
    if (keys.length > MAX_TILES) {
      await Promise.all(keys.slice(0, keys.length - MAX_TILES).map((k) => cache.delete(k)));
    }
  }
  return res;
}

function handleMapRequest(event, url) {
  const p = url.pathname;
  if (p.startsWith("/styles/") || p.startsWith("/sprites/") || p.startsWith("/fonts/") || p === "/planet") {
    event.respondWith(staleWhileRevalidate(event.request, MAP_STATIC_CACHE));
  } else if (p.startsWith("/planet/") || p.startsWith("/natural_earth/")) {
    event.respondWith(tileCacheFirst(event.request));
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only OpenFreeMap is handled cross-origin. Photon (photon.komoot.io) falls through to the
  // network untouched, so geocoding responses are never cached.
  if (url.hostname === MAP_HOST) {
    handleMapRequest(event, url);
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGE_CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || (await caches.match("/offline")) || Response.error();
        }),
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ASSET_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});
