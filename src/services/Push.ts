/**
 * Notifications and the icon badge on this device (phone or computer).
 *
 * Push messages come from Transmissionist on the NAS when the web UI is
 * opened through it (finished downloads, and NordVPN Transmission's messages
 * handed over to it); otherwise from the NordVPN Transmission helper. Both
 * sign and encrypt them themselves. Browsers only allow this on HTTPS pages;
 * on iPhone, also only in the web UI added to the Home Screen (iOS 16.4+).
 */
import { reactive } from 'vue';
import { vpnHas, vpnRequest } from './Vpn';

export type PushState = 'unsupported' | 'needs-https' | 'needs-home-screen' | 'denied' | 'off' | 'on';

export const Push = reactive({
  state: 'off' as PushState,
  busy: false,
  error: '',
  /** Who sends them: 'transmissionist', 'nordvpn', or '' (neither is there). */
  from: '' as '' | 'transmissionist' | 'nordvpn',
  /** Transmissionist serves its own copy of the web UI (and can update it). */
  tmWebUI: false,
});

const TM = '/transmissionist/api/push';

/** A request to Transmissionist's notifications API (same address as this page). */
async function tmRequest(path: string, body: Record<string, any>, ms = 15000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(TM + path, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
    return j;
  } finally {
    clearTimeout(t);
  }
}

let tmKnown: boolean | null = null;

/** Is this page served by Transmissionist, with its notifications? Only a
 *  clear answer is kept: a timeout or a signed-out page asks again later. */
async function tmHere(): Promise<boolean> {
  if (tmKnown !== null) return tmKnown;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(TM, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    if (r.status === 401 || r.status === 403 || r.status >= 500) return false;
    const j = await r.json().catch(() => null);
    tmKnown = !!(r.ok && j && typeof j.key === 'string' && j.from === 'Transmissionist');
    Push.tmWebUI = tmKnown && j.webui === true;
    return tmKnown;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function backend(): Promise<'' | 'transmissionist' | 'nordvpn'> {
  if (await tmHere()) return 'transmissionist';
  return vpnHas('push') ? 'nordvpn' : '';
}

/** The notifications API of whichever sends them. */
function request(path: string, body: Record<string, any>, ms?: number): Promise<any> {
  return Push.from === 'transmissionist' ? tmRequest(path, body, ms) : vpnRequest('/vpn/push' + path, body, ms);
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (navigator as any).standalone === true;

let registration: ServiceWorkerRegistration | null = null;

async function worker(): Promise<ServiceWorkerRegistration | null> {
  if (registration) return registration;
  if (!('serviceWorker' in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register('sw.js', { scope: './' });
    await navigator.serviceWorker.ready;
    return registration;
  } catch (e) {
    return null;
  }
}

function b64ToBytes(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

function deviceName(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || isIOS()) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac OS X/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'Browser';
}

/** Works out what's possible here, and whether this device is signed up. */
export async function refreshPush(): Promise<void> {
  Push.from = await backend();
  if (!window.isSecureContext) { Push.state = 'needs-https'; return; }
  if (isIOS() && !standalone()) { Push.state = 'needs-home-screen'; return; }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window) || !Push.from) {
    Push.state = 'unsupported'; return;
  }
  if (Notification.permission === 'denied') { Push.state = 'denied'; return; }
  const reg = await worker();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) { Push.state = 'off'; return; }
  try {
    const r = await request('', { endpoint: sub.endpoint });
    Push.state = r.subscribed ? 'on' : 'off';
  } catch (e) {
    Push.state = 'off';
  }
}

/** Turns notifications on: must run from a tap (the browser asks first). */
export async function enablePush(): Promise<void> {
  Push.busy = true; Push.error = '';
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { Push.state = perm === 'denied' ? 'denied' : 'off'; return; }
    const reg = await worker();
    if (!reg) throw new Error('This browser couldn\'t start notifications.');
    if (!Push.from) Push.from = await backend();
    const { key } = await request('', {});
    let sub = await reg.pushManager.getSubscription();
    // A subscription made for another key (a reinstalled package) won't work.
    if (sub && sub.options && sub.options.applicationServerKey) {
      const had = new Uint8Array(sub.options.applicationServerKey as ArrayBuffer);
      const want = b64ToBytes(key);
      if (had.length !== want.length || had.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    const j: any = sub.toJSON();
    await request('/subscribe', { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, name: deviceName() });
    // Signed up with Transmissionist: not with the NordVPN helper too, or
    // every notification would come twice.
    if (Push.from === 'transmissionist' && vpnHas('push')) {
      vpnRequest('/vpn/push/unsubscribe', { endpoint: j.endpoint }).catch(() => undefined);
    }
    Push.state = 'on';
  } catch (e: any) {
    Push.error = e?.message || String(e);
  } finally {
    Push.busy = false;
  }
}

export async function disablePush(): Promise<void> {
  Push.busy = true; Push.error = '';
  try {
    const reg = await worker();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await request('/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
      await sub.unsubscribe();
    }
    Push.state = 'off';
  } catch (e: any) {
    Push.error = e?.message || String(e);
  } finally {
    Push.busy = false;
  }
}

export async function testPush(): Promise<void> {
  const reg = await worker();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) throw new Error('Notifications aren\'t on for this device.');
  await request('/test', { endpoint: sub.endpoint }, 30000);
}

// --- icon badge ----------------------------------------------------------------

let lastBadge = -1;

/** The app icon's number: active downloads (0 clears it). */
export function setBadge(n: number): void {
  const nav: any = navigator;
  if (n === lastBadge || !nav.setAppBadge || !window.isSecureContext) return;
  lastBadge = n;
  (n > 0 ? nav.setAppBadge(n) : nav.clearAppBadge()).catch(() => { /* not allowed here */ });
}
