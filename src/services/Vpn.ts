// Status and controls for the "NordVPN for Transmission" Synology package.
//
// Status: the package's helper writes vpn.json into Transmission's web
// folder, so it can be read from the same address as Transmission (also from
// outside the home network).
// Controls: the helper's control service (its port is in vpn.json). It only
// accepts requests that Transmission accepts with the same login.
import { reactive } from 'vue';
import { TransmissionRPC } from './TransmissionRPC';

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
});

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

export async function refreshVpn(): Promise<void> {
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

export async function loadVpnCountries(): Promise<void> {
  if (Vpn.countries.length || !Vpn.controllable) return;
  try {
    Vpn.countries = await getJson(controlBase() + '/vpn/countries', 8000);
  } catch (e) {
    Vpn.countries = [];
  }
}

export async function setVpnEnabled(on: boolean): Promise<void> {
  await post('/vpn/state', { enabled: on });
  if (Vpn.status) Vpn.status.enabled = on;
  setTimeout(refreshVpn, 1500);
}

export async function setVpnCountry(code: string): Promise<void> {
  await post('/vpn/country', { country: code });
  if (Vpn.status) Vpn.status.country = code;
  setTimeout(refreshVpn, 3000);
}

export async function switchVpnServer(): Promise<void> {
  await post('/vpn/reconnect', {});
  setTimeout(refreshVpn, 3000);
}

export function vpnPanelUrl(): string {
  return controlBase() + '/';
}

/** One of: off, on (protected), blocked (enabled, tunnel down: kill switch), stale */
export function vpnState(): 'off' | 'on' | 'blocked' | 'stale' | 'none' {
  if (!Vpn.installed || !Vpn.status) return 'none';
  if (Vpn.stale) return 'stale';
  if (!Vpn.status.enabled) return 'off';
  return Vpn.status.connected ? 'on' : 'blocked';
}
