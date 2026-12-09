// Transmissionic's service worker: notifications only. It caches nothing,
// so the page always comes fresh from the server (an update is never stuck
// behind an old copy).

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (e) { m = { body: event.data ? event.data.text() : '' }; }
  const title = m.title || 'Transmissionic';
  const shown = self.registration.showNotification(title, {
    body: m.body || '',
    tag: m.tag || undefined,          // a newer one with the same tag replaces it
    renotify: !!m.tag,
    icon: 'assets/icon/icon-192.png',
    badge: 'assets/icon/icon-192.png',
    data: { url: m.url || './' },
  });
  const badge = (typeof m.badge === 'number' && self.navigator.setAppBadge)
    ? (m.badge > 0 ? self.navigator.setAppBadge(m.badge) : self.navigator.clearAppBadge()).catch(() => {})
    : Promise.resolve();
  event.waitUntil(Promise.all([shown, badge]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope) && 'focus' in w) return w.focus();
    }
    return self.clients.openWindow(url);
  })());
});
