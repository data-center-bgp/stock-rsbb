import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Everything behind the sign-in (pages, their RSC payloads, any other same-origin request) often
// answers with a redirect (to /login, /ganti-password, ...). The default NetworkFirst rules cache
// those answers, and a cached redirect served to a fetch() later fails with: 'an "opaqueredirect"
// type response was used for a request whose redirect mode is not "manual"', or bounces the router
// between /login and /dashboard. None of it is useful offline (the app queues writes itself), so
// it is never cached: only static assets and cross-origin data keep their caches.
const LIVE_CACHES = new Set(["pages", "pages-rsc", "pages-rsc-prefetch", "others", "apis"]);
const assetCache = defaultCache.filter((entry) => {
  const name = (entry.handler as { cacheName?: string }).cacheName;
  return !name || !LIVE_CACHES.has(name);
});
const sameOriginLive: RuntimeCaching = {
  matcher: ({ sameOrigin }) => sameOrigin,
  handler: new NetworkOnly(),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  // Preloaded navigations come back as an opaque redirect when the page redirects; skip it.
  navigationPreload: false,
  // Asset rules first (fonts, images, JS, CSS); whatever same-origin request is left goes to the network.
  runtimeCaching: [...assetCache, sameOriginLive],
});

// Drop caches written by earlier versions of this worker, which may hold a stale redirect.
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([...LIVE_CACHES].map((name) => caches.delete(name))));
});

serwist.addEventListeners();
