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

/** The page from the server. A connection that fails at once (iPhone reusing
 *  one the NAS has just closed, a moment without signal) is tried again. */
async function fromServer(event, wait) {
  const req = event.request;
  const start = Date.now();
  const attempt = async () => {
    try {
      const pre = await event.preloadResponse;
      if (pre) return pre;
    } catch (e) { /* asked again below */ }
    try {
      return await fetch(req);
    } catch (e) {
      if (Date.now() - start > 3000) throw e; // a slow failure isn't retried
      await new Promise((r) => setTimeout(r, 700));
      return fetch(req);
    }
  };
  // No answer at all (packets lost): the kept copy after 10 seconds, or 3.5
  // on the NAS's home address (at home it answers at once; no answer there
  // means away, and the app then moves to the away address).
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), wait || 10000); });
  try {
    return await Promise.race([attempt(), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Shown when the NAS can't be reached and no copy of the app is kept yet:
 *  better than the browser's own error. */
function unreachable() {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    + '<meta name="color-scheme" content="light dark"><title>Transmissionic</title>'
    + '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,-apple-system,sans-serif;'
    + 'background:#f6f7fb;color:#0f172a;text-align:center;padding:24px;box-sizing:border-box}'
    + 'h1{font-size:20px;margin:0 0 8px}p{color:#5f6e84;margin:0 0 20px}'
    + 'button{font:inherit;font-weight:600;border:0;border-radius:10px;height:44px;padding:0 20px;background:#4363ee;color:#fff}'
    + '@media (prefers-color-scheme:dark){body{background:#0a1224;color:#eff4fc}p{color:#9da8be}}</style></head>'
    + '<body><div><h1>Can\'t reach the NAS</h1><p>Check the connection, then try again.</p>'
    + '<button onclick="location.reload()">Try again</button></div>'
    // The other address (home or QuickConnect), when Transmissionist told
    // the app both and the NAS answers there.
    + '<script>(function(){try{'
    + 'if(localStorage.getItem("transmissionist.addresses.off")==="1")return;'
    + 'var a=JSON.parse(localStorage.getItem("transmissionist.addresses")||"null");if(!a)return;'
    + 'var t=[a.home,a.away].map(function(u){try{return new URL(u)}catch(e){return null}}).filter(function(u){'
    + 'return u&&u.origin!==location.origin&&!(location.protocol==="https:"&&u.protocol==="http:")});'
    + 'if(!t.length)return;var p=document.querySelector("p");p.textContent="Trying your other address\\u2026";'
    + 'var i=0;(function next(){if(i>=t.length){p.textContent="Check the connection, then try again.";return}'
    + 'var w=t[i++],c=new AbortController();setTimeout(function(){c.abort()},6000);'
    + 'fetch(w.origin+"/transmissionist/ping",{cache:"no-store",credentials:"omit",signal:c.signal}).then(function(r){'
    + 'if(r.status!==204)throw 0;w.searchParams.set("moved","1");w.hash=location.hash;location.replace(w.href)}).catch(next)})()'
    + '}catch(e){}})()</script></body></html>';
  return new Response(html, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

// Whether this is the NAS's home address, as the app last said
// (Transmissionist's home and away addresses).
const WHERE = () => new URL('./__where', self.registration.scope).href;
async function isHomeAddress() {
  try {
    const r = await (await caches.open(SHELL)).match(WHERE());
    return !!r && (await r.text()) === 'home';
  } catch (e) { return false; }
}
self.addEventListener('message', (event) => {
  const w = event.data && event.data.where;
  if (w !== 'home' && w !== 'away' && w !== 'other') return;
  event.waitUntil(caches.open(SHELL).then((c) => c.put(WHERE(), new Response(w))).catch(() => undefined));
});

async function page(event) {
  const req = event.request;
  try {
    const res = await fromServer(event, (await isHomeAddress()) ? 3500 : 10000);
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
    // other page under it gets a short "can't reach the NAS" page.
    const rel = new URL(req.url).pathname.slice(scopePath().length);
    if (rel === '' || rel === 'index.html') {
      try {
        const shell = await (await caches.open(SHELL)).match(new URL('./', self.registration.scope).href);
        if (shell) return shell;
      } catch (e2) { /* nothing kept */ }
    }
    return unreachable();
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
