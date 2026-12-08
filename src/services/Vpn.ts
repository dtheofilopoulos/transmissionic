// Status and controls for the "NordVPN for Transmission" Synology package.
//
// Status: the package's helper writes vpn.json into Transmission's web
// folder, so it can be read from the same address as Transmission (also from
// outside the home network).
// Controls: the helper's control service (its port is in vpn.json). It only
// accepts requests that Transmission accepts with the same login.
import { reactive } from 'vue';
import { TransmissionRPC } from './TransmissionRPC';
import { UserSettings } from './UserSettings';

export interface VpnStatus {
  enabled: boolean;
  connected: boolean;
  country: string;
  kill_switch: boolean;
  api_port?: number;
  server?: string;
  server_city?: string;
  exit_ip?: string;
  protected?: boolean;
  last_handshake_seconds?: number;
  error?: string;
  transmission: { found: boolean; kind?: string; bound: boolean; notice?: string };
  updated: string;
}

export const Vpn = reactive({
  installed: false,
  controllable: false,
  stale: false,
  status: null as VpnStatus | null,
  countries: [] as Array<{ code: string; name: string }>,
  // A change the user asked for that the helper hasn't finished yet
  pending: null as null | 'on' | 'off' | 'switch',
  // While switching: the server being left, and the country being switched to
  switchFrom: '',
  switchTo: '',
});

let pendingSince = 0;
let countriesTried = 0;
let countriesLoading = false;

let timer: ReturnType<typeof setInterval> | undefined;
let lastHost = '';

function opts(): Record<string, any> {
  return (TransmissionRPC as any).options || {};
}

// Behind a login proxy that forwards /vpn/ to the helper, the
// controls go through the page's own address: the proxy adds Transmission's
// login, and it keeps working over HTTPS.
let sameOrigin = false;

function controlBase(): string {
  if (sameOrigin) return window.location.origin;
  const o = opts();
  const port = Vpn.status?.api_port || 9095;
  return (o.https ? 'https' : 'http') + '://' + o.host + ':' + port;
}

function statusFileUrl(): string {
  return TransmissionRPC.getRequestUrl().replace(/rpc\/?$/, 'web/vpn.json');
}

function headers(json = false): Record<string, string> {
  const h: Record<string, string> = TransmissionRPC.getHeaders({});
  if (!json) delete h['Content-Type'];
  return h;
}

async function getJson(url: string, ms = 4000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: headers(), cache: 'no-store', signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

async function post(path: string, body: Record<string, any>): Promise<void> {
  const r = await fetch(controlBase() + path, { method: 'POST', headers: headers(true), body: JSON.stringify(body) });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || 'HTTP ' + r.status);
  }
}

function settle(): void {
  const s = Vpn.status;
  if (Vpn.pending && s) {
    const done = Vpn.pending === 'on' ? (s.enabled && (s.connected || !!s.error))
      : Vpn.pending === 'switch' ? (s.connected && !!s.server && s.server !== Vpn.switchFrom) || (!!s.error && !s.connected)
      : (!s.enabled && !s.transmission?.bound);
    if (done || Date.now() - pendingSince > 45000) Vpn.pending = null;
  }
  if (Vpn.pending) setTimeout(refreshVpn, 1500); // follow the change closely
  if (Vpn.controllable && !Vpn.countries.length && Date.now() - countriesTried > 30000) loadVpnCountries();
}

export async function refreshVpn(): Promise<void> {
  await refreshOnce();
  settle();
}

async function refreshOnce(): Promise<void> {
  const host = opts().host || '';
  if (!host) {
    // Not connected to a server yet: try again shortly.
    setTimeout(refreshVpn, 1500);
    return;
  }
  if (host !== lastHost) {
    lastHost = host;
    Vpn.installed = false;
    Vpn.controllable = false;
    Vpn.status = null;
    Vpn.countries = [];
  }
  // 1a. The control service through the page's own address (login proxy).
  try {
    const s = await getJson(window.location.origin + '/vpn/status', 3000);
    if (s && typeof s.enabled === 'boolean') {
      sameOrigin = true;
      Vpn.status = s;
      Vpn.installed = true;
      Vpn.controllable = true;
      Vpn.stale = false;
      return;
    }
  } catch (e) {
    // not behind a proxy that forwards /vpn/
  }
  sameOrigin = false;
  // 1b. The control service on its own port.
  if (Vpn.status?.api_port) {
    try {
      Vpn.status = await getJson(controlBase() + '/vpn/status', 3000);
      Vpn.installed = true;
      Vpn.controllable = true;
      Vpn.stale = false;
      return;
    } catch (e) {
      Vpn.controllable = false;
    }
  }
  // 2. The status file next to the web interface.
  try {
    const s = await getJson(statusFileUrl());
    if (s && typeof s.enabled === 'boolean') {
      const firstSight = !Vpn.status?.api_port;
      Vpn.status = s;
      Vpn.installed = true;
      Vpn.stale = Date.now() - Date.parse(s.updated) > 2 * 60 * 1000;
      if (firstSight && s.api_port) await refreshVpn();
      return;
    }
  } catch (e) {
    // not installed, or not served by Transmission
  }
  Vpn.installed = false;
  Vpn.status = null;
}

export function startVpnPolling(): void {
  if (timer) return;
  refreshVpn();
  timer = setInterval(refreshVpn, 10000);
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
  try {
    // NordVPN's list is large: give the helper time to fetch it the first time
    const list = await getJson(controlBase() + '/vpn/countries', 30000);
    if (Array.isArray(list)) Vpn.countries = list;
  } catch (e) {
    // retried on a later refresh
  } finally {
    countriesLoading = false;
  }
}

export async function setVpnEnabled(on: boolean): Promise<void> {
  Vpn.pending = on ? 'on' : 'off';
  pendingSince = Date.now();
  try {
    await post('/vpn/state', { enabled: on });
  } catch (e) {
    Vpn.pending = null;
    throw e;
  }
  setTimeout(refreshVpn, 800);
}

function startSwitch(country: string): void {
  Vpn.pending = Vpn.status?.enabled ? 'switch' : 'on';
  Vpn.switchFrom = Vpn.status?.server || '';
  Vpn.switchTo = country;
  pendingSince = Date.now();
}

/** Choosing a country moves to it straight away (and turns the VPN on if it was off). */
export async function setVpnCountry(code: string): Promise<void> {
  const wasOn = !!Vpn.status?.enabled;
  startSwitch(code);
  try {
    await post('/vpn/country', { country: code });
    if (!wasOn) await post('/vpn/state', { enabled: true });
  } catch (e) {
    Vpn.pending = null;
    throw e;
  }
  if (Vpn.status) Vpn.status.country = code;
  setTimeout(refreshVpn, 800);
}

export async function switchVpnServer(): Promise<void> {
  startSwitch(Vpn.status?.country || '');
  try {
    await post('/vpn/reconnect', {});
  } catch (e) {
    Vpn.pending = null;
    throw e;
  }
  setTimeout(refreshVpn, 800);
}

export function vpnPanelUrl(): string {
  return controlBase() + '/';
}

/**
 * off, on (protected), connecting / disconnecting (a change in progress),
 * blocked (on, but the tunnel failed: the kill switch holds Transmission back),
 * stale (the helper stopped reporting).
 */
export function vpnState(): 'off' | 'on' | 'connecting' | 'switching' | 'disconnecting' | 'blocked' | 'stale' | 'none' {
  if (!Vpn.installed || !Vpn.status) return 'none';
  if (Vpn.stale) return 'stale';
  if (Vpn.pending === 'off') return 'disconnecting';
  if (Vpn.pending === 'switch') return 'switching';
  if (Vpn.pending === 'on' && !Vpn.status.connected) return 'connecting';
  if (!Vpn.status.enabled) return 'off';
  if (Vpn.status.connected) return 'on';
  // Turned on but not connected: still connecting, unless the helper reports a failure
  return Vpn.status.error ? 'blocked' : 'connecting';
}

/** What the switch should show: the requested state while a change is in progress. */
export function vpnWanted(): boolean {
  if (Vpn.pending) return Vpn.pending !== 'off';
  return !!Vpn.status?.enabled;
}
