/**
 * Notifications and the icon badge on this device (phone or computer).
 *
 * Push messages come from the NordVPN Transmission helper on the NAS (it
 * signs and encrypts them itself). Browsers only allow this on HTTPS pages;
 * on iPhone, also only in the web UI added to the Home Screen (iOS 16.4+).
 */
import { reactive } from 'vue';
import { vpnHas, vpnRequest } from './Vpn';

export type PushState = 'unsupported' | 'needs-https' | 'needs-home-screen' | 'denied' | 'off' | 'on';

export const Push = reactive({
  state: 'off' as PushState,
  busy: false,
  error: '',
});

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
  if (!window.isSecureContext) { Push.state = 'needs-https'; return; }
  if (isIOS() && !standalone()) { Push.state = 'needs-home-screen'; return; }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window) || !vpnHas('push')) {
    Push.state = 'unsupported'; return;
  }
  if (Notification.permission === 'denied') { Push.state = 'denied'; return; }
  const reg = await worker();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) { Push.state = 'off'; return; }
  try {
    const r = await vpnRequest('/vpn/push', { endpoint: sub.endpoint });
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
    const { key } = await vpnRequest('/vpn/push', {});
    let sub = await reg.pushManager.getSubscription();
    // A subscription made for another key (a reinstalled helper) won't work.
    if (sub && sub.options && sub.options.applicationServerKey) {
      const had = new Uint8Array(sub.options.applicationServerKey as ArrayBuffer);
      const want = b64ToBytes(key);
      if (had.length !== want.length || had.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    const j: any = sub.toJSON();
    await vpnRequest('/vpn/push/subscribe', { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, name: deviceName() });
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
      await vpnRequest('/vpn/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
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
  await vpnRequest('/vpn/push/test', { endpoint: sub.endpoint }, 30000);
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
