/* Shows service alerts, even when the app is closed (sent by src/lib/push/send.ts).
 * It caches nothing, so everyone always gets the latest version of the app. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {}
  // Always show something: browsers withdraw permission after silent pushes.
  event.waitUntil(
    self.registration.showNotification(message.title || "Creative Diesel", {
      body: message.body || "",
      icon: "/icons/icon-192.png",
      tag: message.tag,
      renotify: Boolean(message.tag),
      data: { url: message.url || "/service" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/service", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).pathname === target.pathname);
      return open ? open.focus() : self.clients.openWindow(target.href);
    })()
  );
});
