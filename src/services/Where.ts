// Home and away: with Transmissionist, the web UI has two addresses.
//
//   - home: the NAS's own address on the home network (with Synology's
//     HTTPS name for it when the QuickConnect certificate names it);
//   - away: <QuickConnect ID>.direct.quickconnect.to.
//
// Transmissionist says which ones they are (/transmissionist/api/addresses).
// They're kept here, so even a copy of the app opened without the NAS knows
// them. At each start the app checks, in the background, whether the other
// address suits where the device is now, and moves there:
//   - opened on the away address and the NAS answers at home: home;
//   - opened on the home address and the NAS doesn't answer there, but does
//     away: away.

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
      if (hiddenAt && Date.now() - hiddenAt > 30000) Where.check().catch(() => undefined);
    });
    window.addEventListener('online', () => { Where.check().catch(() => undefined); });
  },

  /** Ask Transmissionist for the addresses and keep them. */
  async refresh(): Promise<void> {
    try {
      const r = await fetch('/transmissionist/api/addresses', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) return;
      const a = await r.json() as Addresses;
      if (a && (valid(a.home) || valid(a.away))) {
        localStorage.setItem(KEY, JSON.stringify({ home: a.home || '', away: a.away || '' }));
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
    if (location.origin === away.origin) {
      if (await answers(home, 1500)) go(home);
    } else if (location.origin === home.origin) {
      // Opened at home but the page came from the kept copy: away now?
      if (!(await answers(home, 2500)) && await answers(away, 6000)) go(away);
    }
  },
};
