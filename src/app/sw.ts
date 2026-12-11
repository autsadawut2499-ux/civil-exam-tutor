/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { NetworkOnly } from "serwist";
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) => url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    {
      // Never serve page HTML from a cache. Cached HTML points at old hashed
      // JS/CSS chunks, which is what made old UI appear after a deploy.
      // Offline still works via the `/~offline` fallback below.
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();

// On every new deploy, the new service worker activates and removes every
// runtime cache that was not created by Serwist itself (those are prefixed
// "serwist"). This clears stale pages, RSC payloads, and old chunk caches.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => !name.startsWith("serwist"))
          .map((name) => caches.delete(name)),
      );
    })(),
  );
});
