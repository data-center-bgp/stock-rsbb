import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Pages and their RSC payloads are behind a sign-in and often answer with a redirect (to /login,
// /ganti-password, ...). The default NetworkFirst rules cache those answers, and a cached redirect
// served to a fetch() later fails with: 'an "opaqueredirect" type response was used for a request
// whose redirect mode is not "manual"'. These pages are never useful offline, so skip the cache.
const livePages: RuntimeCaching = {
  matcher: ({ request, sameOrigin, url: { pathname } }) =>
    sameOrigin && !pathname.startsWith("/api/") && (request.mode === "navigate" || request.headers.get("RSC") === "1"),
  handler: new NetworkOnly(),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  // Preloaded navigations come back as an opaque redirect when the page redirects; skip it.
  navigationPreload: false,
  runtimeCaching: [livePages, ...defaultCache],
});

// Drop page caches written by earlier versions of this worker, which may hold a stale redirect.
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all(["pages", "pages-rsc", "pages-rsc-prefetch"].map((name) => caches.delete(name))));
});

serwist.addEventListeners();
