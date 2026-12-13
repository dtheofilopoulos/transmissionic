/**
 * Update checks against this fork's GitHub releases.
 *
 * The WebUI is a set of static files served by Transmission, so the browser
 * cannot replace them itself. Installing is done on the server by
 * scripts/webui-updater.sh (e.g. from Synology's Task Scheduler), which also
 * writes `updater.json` next to index.html. When that file is present the UI
 * knows automatic updates are set up and tells the user so.
 *
 * With the NordVPN Transmission package installed, its helper (which runs as
 * root on the NAS) can also install an update on request: "Update now".
 * Opened through Transmissionist, "Update now" updates Transmissionist's own
 * copy instead (it answers /vpn/webui itself).
 */
import { reactive } from 'vue';
import { isPlatform } from '@ionic/vue';
import { Preferences } from '@capacitor/preferences';
import { UserSettings } from './UserSettings';
import { Locale } from './Locale';
import { vpnHas, vpnRequest } from './Vpn';
import { Push } from './Push';

/** Opened through Transmissionist: it keeps its own copy of the web UI and
 *  answers /vpn/webui itself, on this page's own address. */
function viaTransmissionist(): boolean {
  return Push.from === 'transmissionist' && Push.tmWebUI;
}

async function webuiRequest(path: string, body?: Record<string, any>): Promise<any> {
  if (!viaTransmissionist()) return vpnRequest(path, body);
  const r = await fetch(path, body === undefined
    ? { cache: 'no-store', credentials: 'same-origin' }
    : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}

export const GITHUB_REPO = process.env.GITHUB_REPO || "dtheofilopoulos/Transmissionic";
export const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
const CHECK_INTERVAL = 6 * 60 * 60 * 1000; // 6 hours

export function currentVersion(): string {
  return `v${process.env.PACKAGE_VERSION || "1.0.0"}`;
}

export function isNewerVersion(current: string, latest: string): boolean {
  const parse = (v: string) => (v || "").replace(/^v/i, "").split(/[.-]/).map((n) => parseInt(n));
  const a = parse(current);
  const b = parse(latest);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = isNaN(a[i]) ? 0 : a[i];
    const y = isNaN(b[i]) ? 0 : b[i];
    if (y > x) return true;
    if (y < x) return false;
  }
  return false;
}

export const Updates = {
  state: reactive({
    checked: false,
    checking: false,
    error: "",
    available: false,
    latest: "",
    url: "",
    notes: "",
    // Info written by the server-side updater, if installed
    autoUpdate: null as null | Record<string, any>,
    // "Update now" through the NordVPN package's helper
    installing: false,
    installStep: "",
    installError: "",
  }),

  /** Whether this NAS can install the update itself. */
  canInstall(): boolean {
    return this.isWebUI() && (vpnHas("webui-update") || viaTransmissionist());
  },

  /** Installs the latest release on the NAS, then reloads the page. */
  async install(): Promise<void> {
    if (this.state.installing) return;
    this.state.installing = true;
    this.state.installError = "";
    this.state.installStep = "checking";
    try {
      await webuiRequest("/vpn/webui/update", {});
      const until = Date.now() + 5 * 60 * 1000;
      for (;;) {
        await new Promise((r) => setTimeout(r, 1500));
        let st: any;
        try {
          st = await webuiRequest("/vpn/webui");
        } catch (e) {
          if (Date.now() > until) throw e;
          continue; // a slow answer while unpacking: ask again
        }
        this.state.installStep = st.step || "";
        if (!st.running) {
          if (st.error) throw new Error(st.error);
          break;
        }
        if (Date.now() > until) throw new Error(Locale.updateTimeout || "The update is taking too long; check again in a minute.");
      }
      this.state.installStep = "reloading";
      // Fresh index.html: the scripts it loads have new names in each build
      const u = new URL(window.location.href);
      u.searchParams.set("updated", Date.now().toString(36));
      window.location.replace(u.toString());
    } catch (e: any) {
      this.state.installError = e?.message || String(e);
      this.state.installing = false;
    }
  },

  isWebUI(): boolean {
    return !isPlatform("electron") && !isPlatform("capacitor");
  },

  async loadUpdaterInfo(): Promise<void> {
    if (!this.isWebUI()) return;
    try {
      const response = await fetch(`updater.json?t=${Date.now()}`, { cache: "no-store" });
      if (response.ok) {
        this.state.autoUpdate = await response.json();
      }
    } catch (e) {
      this.state.autoUpdate = null;
    }
  },

  async check(): Promise<boolean> {
    this.state.checking = true;
    this.state.error = "";
    try {
      const response = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store",
      });
      if (response.status === 404) {
        // No release published yet
        this.state.available = false;
        this.state.checked = true;
        return false;
      }
      if (response.status === 403 || response.status === 429) {
        // GitHub allows 60 anonymous API requests per hour per address
        throw new Error(Locale.updateCheckLimited);
      }
      if (!response.ok) throw new Error(`GitHub: HTTP ${response.status}`);
      const result = await response.json();
      const tag = result.tag_name || result.name || "";
      this.state.latest = tag;
      this.state.url = result.html_url || `${RELEASES_URL}/tag/${tag}`;
      this.state.notes = result.body || "";
      this.state.available = !result.prerelease && isNewerVersion(currentVersion(), tag);
      this.state.checked = true;
      await Preferences.set({ key: "lastUpdateCheck", value: Date.now().toString() });
      // Remembered so the dot on About survives a reload between checks.
      await Preferences.set({ key: "latestRelease", value: result.prerelease ? "" : tag });
    } catch (e: any) {
      this.state.error = e.message || "Error";
    } finally {
      this.state.checking = false;
    }
    await this.loadUpdaterInfo();
    return this.state.available;
  },

  /**
   * Called on startup: checks at most every few hours and shows a toast
   * once per new version.
   */
  async checkInBackground(notify: (text: string) => void): Promise<void> {
    if (!this.isWebUI() || !UserSettings.state.checkForUpdates) return;
    // What the last check found, until the next one: keeps the dot showing.
    const known = (await Preferences.get({ key: "latestRelease" })).value || "";
    const cachedNewer = !!known && isNewerVersion(currentVersion(), known);
    if (cachedNewer && !this.state.checked) {
      this.state.latest = known;
      this.state.url = `${RELEASES_URL}/tag/${known}`;
      this.state.available = true;
    }
    const last = parseInt((await Preferences.get({ key: "lastUpdateCheck" })).value || "0");
    // A remembered newer version is confirmed sooner (it may have been
    // withdrawn, or the releases renumbered), at most every 10 minutes.
    if (Date.now() - last < (cachedNewer ? 10 * 60 * 1000 : CHECK_INTERVAL)) return;
    if (await this.check()) {
      const notified = (await Preferences.get({ key: "notifiedUpdate" })).value;
      if (notified !== this.state.latest) {
        await Preferences.set({ key: "notifiedUpdate", value: this.state.latest });
        notify(this.state.latest);
      }
    }
  },

  /** Checks again every few hours while the page stays open and visible. */
  watch(notify: (text: string) => void): void {
    const tick = () => { if (document.visibilityState === "visible") this.checkInBackground(notify); };
    this.checkInBackground(notify);
    setInterval(tick, 30 * 60 * 1000); // cheap: checkInBackground skips until CHECK_INTERVAL passed
    document.addEventListener("visibilitychange", tick);
  },
};
