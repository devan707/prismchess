/* Prism Chess push notification service worker.
 * Dedicated to web push only — does not cache app assets.
 */

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/** News about an online game shows inside the page while someone has it open, so the phone
 *  doesn't say it a second time. Safari takes the permission away when a push shows nothing,
 *  so there it always shows. */
async function alreadyTold(payload) {
  if (!String(payload.tag || "").startsWith("match:")) return false;
  if (!/Chrome|Chromium|Firefox|Edg/.test(self.navigator.userAgent)) return false;
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return pages.some((page) => page.visibilityState === "visible");
}

self.addEventListener("push", (event) => {
  let payload = { title: "Prism Chess", body: "You have a new notification" };
  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch (_e) {
      payload.body = event.data.text();
    }
  }
  const options = {
    body: payload.body,
    icon: payload.icon || "/icons/icon-192.png?v=4",
    // The little symbol at the top of an Android phone: only its see-through parts count, not its colors.
    badge: "/icons/badge-96.png",
    tag: payload.tag,
    renotify: !!payload.tag,
    data: { url: payload.url || "/" },
    requireInteraction: false,
  };
  event.waitUntil(
    (async () => {
      if (await alreadyTold(payload)) return;
      // The daily check. A push has to show something, so it does, without a sound, and it's gone again.
      if (payload.check) {
        await self.registration.showNotification(payload.title, { ...options, silent: true, renotify: false });
        // Some phones list it only a moment later. Until then there's nothing to put away.
        for (let i = 0; i < 6; i++) {
          await new Promise((r) => setTimeout(r, 500));
          const shown = await self.registration.getNotifications({ tag: payload.tag });
          shown.forEach((n) => n.close());
          if (shown.length) break;
        }
        return;
      }
      await self.registration.showNotification(payload.title, options);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        try {
          const url = new URL(client.url);
          if (url.origin === self.location.origin) {
            await client.focus();
            if ("navigate" in client) await client.navigate(targetUrl);
            return;
          }
        } catch (_e) {
          /* ignore */
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
