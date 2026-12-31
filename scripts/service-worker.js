// The template of public/sw.js. `npm run build` fills in the values below, so every release has a cache of its own.
const VERSION = "__VERSION__";
const FILES = /*__FILES__*/ [];

const CACHE = `deceng-trip-${VERSION}`;
/** Every page of the app starts from the same document and reads the trip from its address, so one copy serves them all. */
const SHELL = "/";
const IS_APP = /^\/(trips(\/[^/]+(\/(itinerary|packing|expenses|survival))?)?\/?)?$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(FILES);
      const page = await fetch(SHELL, { cache: "reload" });
      // The WiFi of an airport may answer with its own sign-in page. That must never be stored as the app.
      if (!page.ok || page.redirected || !(await page.clone().text()).includes("deceng-trip-shell")) throw new Error("This is not the app");
      await cache.put(SHELL, page);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = (await caches.keys()).filter((name) => name.startsWith("deceng-trip-") && name !== CACHE);
      // The release before this one stays for tabs that are still open on it.
      await Promise.all(names.slice(0, -1).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Only reads from this site. Rates and the reader for bookings are always asked fresh.
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if (request.mode === "navigate") {
    // The stored copy first, also with a connection. A slow or captive network then can't stand between somebody and a ticket.
    if (IS_APP.test(url.pathname)) event.respondWith((async () => (await (await caches.open(CACHE)).match(SHELL, { ignoreVary: true })) ?? fetch(request))());
    return;
  }
  if (request.headers.get("RSC") === "1") return;
  // These files have a hash in their address or belong to this release, so a stored copy is never out of date.
  event.respondWith((async () => (await caches.match(request, { ignoreVary: true })) ?? fetch(request))());
});
