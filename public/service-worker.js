/*
 * Clean-up service worker. This website does not use a service worker, but an older app that
 * used to live on friendsfood.co.uk installed one in some browsers. When a browser checks for
 * an update it gets this file, which removes itself and the old caches, then reloads open tabs.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.registration.unregister();
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      const tabs = await self.clients.matchAll({ type: "window" });
      tabs.forEach((tab) => tab.navigate(tab.url));
    })(),
  );
});
