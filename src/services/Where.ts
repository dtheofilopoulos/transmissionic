// Home and away: with Transmissionist, the web UI has two addresses.
//
//   - home: the NAS's own address on the home network, by Synology's HTTPS
//     name for it (10-27-27-100.<QuickConnect ID>.direct.quickconnect.to);
//   - away: your own name for the home (a Synology DDNS name) when there's a
//     certificate for it, else the home's public address by Synology's name
//     for it (91-138-130-157.<ID>.direct.quickconnect.to), which changes
//     when the provider gives the home a new address.
//
// The app stays on the address it was opened on while that one answers: a
// move is another site to the phone (outside the full-screen app, with its
// own sign-in). Only when it doesn't answer (the page came from the kept
// copy) does the app move: home if the NAS answers there, else away.
//
// Transmissionist says which ones they are (/transmissionist/api/addresses);
// the app asks again at each start and whenever it comes back, so it learns
// a new away name whenever it reaches the NAS. They're kept here, so even a
// copy of the app opened without the NAS knows them.

interface Addresses { home?: string; away?: string }

const KEY = 'transmissionist.addresses';
const OFF = 'transmissionist.addresses.off';
const MOVED = 'moved';

function saved(): Addresses | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null');
    return a && typeof a === 'object' ? a : null;
  } catch (e) { return null; }
}

function valid(u?: string): URL | null {
  if (!u) return null;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x : null;
  } catch (e) { return null; }
}

/** Does Transmissionist answer at this address, from here, within the time? */
async function answers(base: URL, ms: number): Promise<boolean> {
  // An https page can't ask an http address (the browser blocks it).
  if (location.protocol === 'https:' && base.protocol === 'http:') return false;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(base.origin + '/transmissionist/ping', { cache: 'no-store', credentials: 'omit', signal: ctl.signal });
    return r.status === 204;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(t);
  }
}

function go(to: URL) {
  const u = new URL(to.href);
  u.searchParams.set(MOVED, '1');
  u.hash = location.hash;
  location.replace(u.href);
}

export const Where = {
  enabled(): boolean {
    try { return localStorage.getItem(OFF) !== '1'; } catch (e) { return true; }
  },

  setEnabled(on: boolean) {
    try {
      if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1');
    } catch (e) { /* not kept */ }
  },

  /** Both addresses known, and the app can move between them (an https
   *  page can't check an http one), so the setting is worth showing. */
  known(): boolean {
    const a = saved();
    const home = valid(a?.home), away = valid(a?.away);
    return !!(home && away && home.origin !== away.origin && home.protocol === away.protocol);
  },

  /** Check again when the app comes back after a while (a Home Screen app is
   *  mostly resumed, not started) or the connection returns. */
  watch() {
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 30000) Where.check().finally(() => Where.refresh());
    });
    window.addEventListener('online', () => { Where.check().finally(() => Where.refresh()); });
  },

  /** Ask Transmissionist for the addresses and keep them. */
  async refresh(): Promise<void> {
    try {
      const r = await fetch('/transmissionist/api/addresses', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) return;
      const a = await r.json() as Addresses;
      if (a && (valid(a.home) || valid(a.away))) {
        // A missing one (the NAS couldn't look up the home's public address
        // just then) keeps the one known before.
        const before = saved() || {};
        const kept = { home: valid(a.home) ? a.home : (before.home || ''), away: valid(a.away) ? a.away : (before.away || '') };
        localStorage.setItem(KEY, JSON.stringify(kept));
        // The service worker waits less for the home address (see sw.js).
        const home = valid(kept.home), away = valid(kept.away);
        const where = home && location.origin === home.origin ? 'home' : away && location.origin === away.origin ? 'away' : 'other';
        navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ where })).catch(() => undefined);
      }
    } catch (e) { /* not Transmissionist, or offline */ }
  },

  /** At start: move to the address that suits where the device is. */
  async check(): Promise<void> {
    // Just moved here: not again this time (no back and forth).
    const here = new URL(location.href);
    if (here.searchParams.has(MOVED)) {
      here.searchParams.delete(MOVED);
      history.replaceState(history.state, '', here.pathname + here.search + here.hash);
      return;
    }
    if (!Where.enabled()) return;
    const a = saved();
    const home = valid(a?.home), away = valid(a?.away);
    if (!home || !away || home.origin === away.origin) return;
    // The address in use answers: it stays. Each move is another site to
    // the phone (shown outside the full-screen app, with its own sign-in),
    // so the app moves only when it has to.
    // Twice, a while each, so a slow moment on mobile data isn't taken
    // for "no answer".
    const cur = new URL(location.href);
    const t0 = Date.now();
    if (await answers(cur, 5000)) return;
    // A second try only when the first ran out of time (slow data), not when
    // it failed at once (unreachable) or the device is offline.
    if (navigator.onLine && Date.now() - t0 >= 4500 && await answers(cur, 5000)) return;
    // Another address altogether (your own domain, say) is left alone.
    const qc = home.hostname.split('.').slice(1).join('.');
    const known = location.origin === home.origin || location.origin === away.origin ||
      (qc.endsWith('.direct.quickconnect.to') && location.hostname.endsWith('.' + qc));
    if (!known) return;
    // It doesn't answer (the page came from the kept copy): home, then away.
    if (location.origin !== home.origin && await answers(home, 1500)) { go(home); return; }
    if (location.origin !== away.origin && await answers(away, 6000)) go(away);
  },
};
