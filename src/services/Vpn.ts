// Status and controls for the "NordVPN Transmission" Synology package.
//
// Status: the package's helper writes vpn.json into Transmission's web
// folder, so it can be read from the same address as Transmission (also from
// outside the home network).
// Controls: the helper's control service, either through the page's own
// address (a login proxy that forwards /vpn/) or on its own port (in
// vpn.json). It only accepts requests that Transmission accepts with the same
// login.
//
// One polling loop does all the reading: one request at a time, quicker while
// a change is under way, slower while the NAS can't be reached, and paused
// while the page is in the background.
import { reactive } from 'vue';
import { TransmissionRPC } from './TransmissionRPC';
import { UserSettings } from './UserSettings';
import { Locale } from './Locale';

export interface VpnStatus {
  enabled: boolean;
  connected: boolean;
  /** Connected, and Transmission's own traffic is on the VPN (newer helpers). */
  secure?: boolean;
  country: string;
  kill_switch: boolean;
  api_port?: number;
  server?: string;
  server_city?: string;
  server_pinned?: string;
  exit_ip?: string;
  protected?: boolean;
  last_handshake_seconds?: number;
  connected_since?: string;
  rx_bytes?: number;
  tx_bytes?: number;
  server_country?: string;
  error?: string;
  /** Seconds between rewrites of an unchanged status file (newer helpers). */
  heartbeat?: number;
  /** What the helper offers beyond on/off and countries (newer helpers). */
  features?: string[];
  transmission: { found: boolean; kind?: string; bound: boolean; notice?: string };
  updated: string;
}

type Pending = null | 'on' | 'off' | 'switch';

export const Vpn = reactive({
  installed: false,
  controllable: false,
  stale: false,
  status: null as VpnStatus | null,
  countries: [] as Array<{ code: string; name: string }>,
  // A change the user asked for that the helper hasn't finished yet
  // ('switch' is a new country, or the fastest server).
  pending: null as Pending,
  // While switching: the server being left, and the country being switched to
  switchFrom: '',
  switchTo: '',
});

const POLL = 10000; // normal
const POLL_FAST = 1500; // while a change is under way
const POLL_MAX = 60000; // the NAS can't be reached
const PENDING_LIMIT = 60000; // give up waiting for a change after this
const POST_TIMEOUT = 15000;

let pendingSince = 0;
let countriesTried = 0;
let countriesLoading = false;

let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;
let inFlight = false;
let failures = 0; // polls in a row that reached nothing
let controlFailures = 0; // control-service reads in a row that failed
let generation = 0; // bumps when the server changes: late answers are dropped
let lastHost = '';

// The status file's own time, and when it last changed by our clock: a helper
// that stopped is noticed without comparing two different clocks.
let lastUpdated = '';
let lastUpdatedSeen = 0;

function opts(): Record<string, any> {
  return (TransmissionRPC as any).options || {};
}

// Behind a login proxy that forwards /vpn/ to the helper, the controls go
// through the page's own address: the proxy adds Transmission's login, and it
// keeps working over HTTPS. Probed again now and then if it isn't there.
let sameOrigin = false;
let sameOriginMissAt = 0;

function controlBase(): string {
  if (sameOrigin) return window.location.origin;
  const o = opts();
  const port = Vpn.status?.api_port || 9095;
  return (o.https ? 'https' : 'http') + '://' + o.host + ':' + port;
}

function statusFileUrl(): string {
  return TransmissionRPC.getRequestUrl().replace(/rpc\/?$/, 'web/vpn.json');
}

// The helper's control key, from vpn.json. Transmission serves that file
// behind its own login, so having it shows the right to use the controls,
// also when the browser (not this page) holds Transmission's password.
let controlKey = '';

/** Transmission's login only for Transmission's own host; the control key for the helper. */
function headers(json: boolean, withLogin: boolean, forControl = false): Record<string, string> {
  const h: Record<string, string> = TransmissionRPC.getHeaders({});
  if (!json) delete h['Content-Type'];
  else h['Content-Type'] = 'application/json';
  if (!withLogin) delete h['Authorization'];
  if (forControl && controlKey) h['X-Vpn-Key'] = controlKey;
  return h;
}

function isTransmissionHost(url: string): boolean {
  try {
    return new URL(url, window.location.href).hostname === opts().host;
  } catch (e) {
    return false;
  }
}

async function getJson(url: string, ms = 4000, forControl = false): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: headers(false, isTransmissionHost(url), forControl), cache: 'no-store', signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

async function post(path: string, body: Record<string, any>): Promise<void> {
  const url = controlBase() + path;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), POST_TIMEOUT);
  try {
    const r = await fetch(url, {
      method: 'POST', headers: headers(true, isTransmissionHost(url), true), body: JSON.stringify(body), signal: ctl.signal,
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.error || 'HTTP ' + r.status);
    }
  } catch (e: any) {
    if (e?.name === 'AbortError' || e instanceof TypeError) throw new Error(vpnText('nasNoAnswer') || 'The NAS didn\'t answer. Try again.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

function vpnText(key: string): string {
  return ((Locale as any).vpn || {})[key] || '';
}

function isSecure(s: VpnStatus): boolean {
  return s.secure !== undefined ? s.secure : (s.connected && !!s.transmission?.bound);
}

/** Has the change the user asked for happened? */
function pendingDone(s: VpnStatus): boolean {
  const age = Date.now() - pendingSince;
  // An error only counts once the helper has had time to act on the request.
  const failed = age > 8000 && !!s.error && !s.connected;
  switch (Vpn.pending) {
    case 'on':
      return s.enabled && (isSecure(s) || failed);
    case 'off':
      return !s.enabled && !s.transmission?.bound;
    case 'switch':
      return age > 2500 && s.enabled && ((s.connected && (s.country || '') === Vpn.switchTo) || failed);
  }
  return true;
}

function schedule(ms: number): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(tick, ms);
}

function nextDelay(): number {
  if (Vpn.pending || !opts().host) return POLL_FAST; // a change under way, or not connected yet
  if (!Vpn.installed && !lastUpdated && failures === 0) return POLL_FAST;
  if (failures > 0) return Math.min(POLL * 2 ** Math.min(failures - 1, 3), POLL_MAX);
  return POLL;
}

async function tick(): Promise<void> {
  timer = undefined;
  if (typeof document !== 'undefined' && document.hidden && !Vpn.pending) return; // resumes on visibilitychange
  await refreshVpn();
  if (started) schedule(nextDelay());
}

/** Reads the status now (one read at a time). */
export async function refreshVpn(): Promise<void> {
  if (inFlight) return;
  inFlight = true;
  try {
    await refreshOnce();
  } finally {
    inFlight = false;
  }
  // A change is over when it has happened, or after a minute whatever the
  // helper says (or doesn't): the switch never stays stuck.
  if (Vpn.pending && ((Vpn.status && pendingDone(Vpn.status)) || Date.now() - pendingSince > PENDING_LIMIT)) {
    Vpn.pending = null;
  }
  if (Vpn.controllable && !Vpn.countries.length && Date.now() - countriesTried > 30000) loadVpnCountries();
}

function accept(gen: number, s: any): boolean {
  return gen === generation && !!s && typeof s.enabled === 'boolean';
}

function sawStatus(s: VpnStatus): void {
  Vpn.status = s;
  Vpn.installed = true;
  failures = 0;
  if (s.updated !== lastUpdated) {
    lastUpdated = s.updated;
    lastUpdatedSeen = Date.now();
  }
}

async function refreshOnce(): Promise<void> {
  const host = opts().host || '';
  if (!host) return; // not connected to a server yet; the loop tries again
  if (host !== lastHost) {
    lastHost = host;
    generation++;
    Vpn.installed = false;
    Vpn.controllable = false;
    Vpn.status = null;
    Vpn.countries = [];
    Vpn.pending = null;
    sameOrigin = false;
    sameOriginMissAt = 0;
    lastUpdated = '';
    controlKey = '';
  }
  const gen = generation;

  // 1a. The control service through the page's own address (login proxy).
  if (sameOrigin || Date.now() - sameOriginMissAt > 5 * 60000) {
    try {
      const s = await getJson(window.location.origin + '/vpn/status', 3000);
      if (accept(gen, s)) {
        sameOrigin = true;
        controlFailures = 0;
        sawStatus(s);
        Vpn.controllable = true;
        Vpn.stale = false;
        return;
      }
    } catch (e) {
      // not behind a proxy that forwards /vpn/
    }
    if (gen !== generation) return;
    if (!sameOrigin) sameOriginMissAt = Date.now();
    else if (++controlFailures < 3) return; // keep the last state through a blip
    sameOrigin = false;
  }

  // 1b. The control service on its own port.
  if (Vpn.status?.api_port) {
    try {
      const s = await getJson(controlBase() + '/vpn/status', 3000, true);
      if (accept(gen, s)) {
        controlFailures = 0;
        sawStatus(s);
        Vpn.controllable = true;
        Vpn.stale = false;
        return;
      }
    } catch (e) {
      // the port isn't reachable from here (outside the home network, HTTPS)
    }
    if (gen !== generation) return;
    // One failed read (for example while the tunnel switches) doesn't take
    // the controls away; three in a row do.
    if (++controlFailures >= 3) Vpn.controllable = false;
  }

  // 2. The status file next to the web interface.
  try {
    const s = await getJson(statusFileUrl());
    if (accept(gen, s)) {
      const firstSight = !Vpn.status?.api_port || (!!s.control_key && s.control_key !== controlKey);
      if (s.control_key) controlKey = s.control_key;
      delete s.control_key;
      sawStatus(s);
      // The helper rewrites an unchanged file once per heartbeat (30 minutes
      // from 2.5.1, 10 from 2.0.3, every minute before): stale after two and a half missed.
      const beat = Math.max(60, Number(s.heartbeat) || 60) * 1000;
      Vpn.stale = Date.now() - lastUpdatedSeen > Math.max(3 * 60 * 1000, 2.5 * beat);
      if (firstSight && s.api_port) setTimeout(refreshVpn, 0);
      return;
    }
  } catch (e) {
    // not installed, or not served by Transmission
  }
  if (gen !== generation) return;
  failures++;
  if (failures >= 3) {
    Vpn.installed = false;
    Vpn.controllable = false;
    Vpn.status = null;
  }
}

export function startVpnPolling(): void {
  if (started) return;
  started = true;
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && started && !timer && !inFlight) tick();
    });
  }
  tick();
}

function follow(): void {
  // Follow the change closely from now on.
  schedule(800);
}

// NordVPN's countries, so the picker works even before (or without) the
// helper's live list. Names come from the browser, in the interface language.
const NORD_COUNTRIES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BE BZ BJ BM BT BO BA BW BR BN BG BF KH CA CV KY TD CL CO KM CR HR CY CZ DK DO EC EG SV EE ET FJ FI FR GM GE DE GH GR GL GU GT GY HN HK HU IS IN ID IQ IE IL IT JM JP JO KZ KE KR KW KG LA LV LB LR LY LI LT LU MK MG MW MY MV MT MR MU MX MD MC MN ME MA MZ MM NP NL NZ NG NO PK PA PG PY PE PH PL PT PR QA RO LC SN RS SC SL SG SK SI SO ZA ES LK SR SE CH TW TJ TZ TH TT TN TR UA AE GB US UY UZ VE VN YE ZM IM JE'.split(' ');

function countryName(code: string, fallback = ''): string {
  try {
    const lang = (UserSettings.state.language && UserSettings.state.language !== 'default')
      ? UserSettings.state.language : navigator.language;
    return new (Intl as any).DisplayNames([lang, 'en'], { type: 'region' }).of(code) || fallback || code;
  } catch (e) {
    return fallback || code;
  }
}

/** The countries to offer: the helper's live list when it has arrived, otherwise the built-in one. */
export function vpnCountries(): Array<{ code: string; name: string }> {
  const live = Vpn.countries.filter((c) => /^[A-Z]{2}$/.test(c.code));
  const list = live.length ? live.map((c) => ({ code: c.code, name: countryName(c.code, c.name) }))
    : NORD_COUNTRIES.map((code) => ({ code, name: countryName(code) }));
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadVpnCountries(): Promise<void> {
  if (Vpn.countries.length || !Vpn.controllable || countriesLoading) return;
  countriesLoading = true;
  countriesTried = Date.now();
  const gen = generation;
  try {
    // NordVPN's list is large: give the helper time to fetch it the first time
    const list = await getJson(controlBase() + '/vpn/countries', 30000, true);
    if (gen === generation && Array.isArray(list)) Vpn.countries = list;
  } catch (e) {
    // retried on a later refresh
  } finally {
    countriesLoading = false;
  }
}

function begin(kind: Exclude<Pending, null>, country = ''): void {
  Vpn.pending = kind;
  Vpn.switchFrom = Vpn.status?.server || '';
  Vpn.switchTo = country;
  pendingSince = Date.now();
}

export async function setVpnEnabled(on: boolean): Promise<void> {
  begin(on ? 'on' : 'off');
  try {
    await post('/vpn/state', { enabled: on });
  } catch (e) {
    Vpn.pending = null;
    throw e;
  }
  follow();
}

/**
 * Choosing a country (or '' for the fastest server near you) moves to it
 * straight away, and turns the VPN on if it was off.
 */
export async function setVpnCountry(code: string): Promise<void> {
  if (Vpn.pending && Vpn.switchTo === code) return; // already on its way
  const wasOn = !!Vpn.status?.enabled;
  begin(wasOn ? 'switch' : 'on', code);
  try {
    await post('/vpn/country', { country: code });
    if (!wasOn) await post('/vpn/state', { enabled: true });
  } catch (e) {
    Vpn.pending = null;
    throw e;
  }
  if (Vpn.status) Vpn.status.country = code;
  follow();
}

/**
 * off, on (protected: Transmission's traffic is on the VPN), connecting /
 * switching / disconnecting (a change in progress), blocked (on, but the
 * tunnel failed: the kill switch holds Transmission back), stale (the helper
 * stopped reporting).
 */
export function vpnState(): 'off' | 'on' | 'connecting' | 'switching' | 'disconnecting' | 'blocked' | 'stale' | 'none' {
  const s = Vpn.status;
  if (!Vpn.installed || !s) return 'none';
  if (Vpn.stale) return 'stale';
  if (Vpn.pending === 'off') return 'disconnecting';
  if (Vpn.pending === 'switch') return 'switching';
  if (Vpn.pending === 'on' && !isSecure(s)) return 'connecting';
  if (!s.enabled) return 'off';
  if (isSecure(s)) return 'on';
  // Turned on but not (yet) protecting Transmission: still connecting or
  // moving Transmission over, unless the helper reports a failure
  return s.error && !s.connected ? 'blocked' : 'connecting';
}

/** What the switch should show: the requested state while a change is in progress. */
export function vpnWanted(): boolean {
  if (Vpn.pending) return Vpn.pending !== 'off';
  return !!Vpn.status?.enabled;
}

/** Whether the installed helper offers a feature (such as "rss"). */
export function vpnHas(feature: string): boolean {
  return Vpn.controllable && !!Vpn.status?.features?.includes(feature);
}

/** A JSON request to the helper's control service, with its error message on failure. */
export async function vpnRequest(path: string, body?: Record<string, any>, ms = POST_TIMEOUT): Promise<any> {
  const url = controlBase() + path;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, body === undefined
      ? { headers: headers(false, isTransmissionHost(url), true), cache: 'no-store', signal: ctl.signal }
      : { method: 'POST', headers: headers(true, isTransmissionHost(url), true), body: JSON.stringify(body), signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  } catch (e: any) {
    if (e?.name === 'AbortError' || e instanceof TypeError) throw new Error(vpnText('nasNoAnswer') || 'The NAS didn\'t answer. Try again.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

/** The helper's control address, for links that leave this page (Shortcuts, widgets). */
export function vpnControlBase(): string {
  return controlBase();
}
