// Transmissionic's service worker.
//
// Notifications, and a cache that makes the app start at once on later
// visits. Only files whose names carry the build's fingerprint (js/, css/,
// fonts/, versioned locales) are served from the cache: they never change, so
// an update is never stuck behind an old copy. The page itself always comes
// from the server; only when the server can't be reached is the last copy
// shown, so the app opens and says so.

const ASSETS = 'transmissionic-assets-1';
const SHELL = 'transmissionic-shell-1';
const KEEP = [ASSETS, SHELL];
const MAX_ASSETS = 120;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const k of await caches.keys()) if (!KEEP.includes(k)) await caches.delete(k);
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
  await self.clients.claim();
})()));

const scopePath = () => new URL(self.registration.scope).pathname;

/** A file that never changes once built: its name has the build's fingerprint. */
function immutable(url) {
  if (url.origin !== self.location.origin) return false;
  const rel = url.pathname.slice(scopePath().length);
  // name.<content hash>.ext (the hash: 8 or more letters, digits, - or _)
  if (/^(js|css|fonts|img)\/[^/]+\.[A-Za-z0-9_-]{8,}\.(js|css|woff2?|png|svg|webp)$/.test(rel)) return true;
  return /^locales\/[a-z-]+\.json$/.test(rel) && /(^|&)v=[^&]+/.test(url.search.slice(1));
}

/** A response worth keeping: a real file from this server, not a login or error page. */
const keepable = (r) => r && r.status === 200 && r.type === 'basic' && !r.redirected;

/** And of the kind its name says: never an HTML page in place of a script. */
function rightKind(url, r) {
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html')) return false;
  const ext = url.pathname.split('.').pop();
  if (ext === 'js') return type === '' || type.includes('javascript') || type.includes('ecmascript');
  if (ext === 'css') return type === '' || type.includes('css');
  if (ext === 'json') return type === '' || type.includes('json');
  if (ext === 'png' || ext === 'svg' || ext === 'webp') return type === '' || type.includes('image');
  if (ext === 'woff2' || ext === 'woff') return type === '' || type.includes('font') || type.includes('woff') || type.includes('octet-stream');
  return false;
}

async function keep(cacheName, req, res, url) {
  // Keeping a copy must never cost the answer itself (a full disk, say).
  try {
    if (!keepable(res) || !rightKind(url, res)) return;
    const cache = await caches.open(cacheName);
    await cache.put(req, res.clone());
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - MAX_ASSETS; i++) await cache.delete(keys[i]); // the oldest go
  } catch (e) { /* not kept this time */ }
}

async function fromCacheFirst(event, url) {
  const req = event.request;
  let hit;
  try { hit = await (await caches.open(ASSETS)).match(req); } catch (e) { hit = null; }
  // Languages: the copy kept is used now, and replaced in the background
  // (a rebuild of the same version may bring new texts).
  if (hit && url.pathname.includes('/locales/')) {
    event.waitUntil(fetch(req).then((res) => keep(ASSETS, req, res, url)).catch(() => {}));
    return hit;
  }
  if (hit) return hit;
  const res = await fetch(req);
  await keep(ASSETS, req, res.clone(), url);
  return res;
}

async function page(event) {
  const req = event.request;
  try {
    const res = (await event.preloadResponse) || await fetch(req);
    try {
      const type = res.headers.get('content-type') || '';
      if (keepable(res) && type.includes('text/html')) {
        const text = await res.clone().text();
        // Only Transmissionic's own page is kept (never a proxy's sign-in page).
        if (text.includes('<div id="app"')) {
          const cache = await caches.open(SHELL);
          await cache.put(new URL('./', self.registration.scope).href, new Response(text, { headers: { 'content-type': type } }));
        }
      }
    } catch (e) { /* not kept this time */ }
    return res;
  } catch (e) {
    // Offline: the app itself opens (it says the NAS can't be reached); any
    // other page under it is left to fail as it would.
    const rel = new URL(req.url).pathname.slice(scopePath().length);
    if (rel === '' || rel === 'index.html') {
      try {
        const shell = await (await caches.open(SHELL)).match(new URL('./', self.registration.scope).href);
        if (shell) return shell;
      } catch (e2) { /* nothing kept */ }
    }
    throw e;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === self.location.origin && url.pathname.startsWith(scopePath())) {
    event.respondWith(page(event));
    return;
  }
  if (immutable(url) && !req.headers.has('range')) event.respondWith(fromCacheFirst(event, url));
  // Everything else (Transmission, the NAS helper, vpn.json, settings) is
  // left to the network as before.
});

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
