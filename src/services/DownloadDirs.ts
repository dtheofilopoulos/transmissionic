/**
 * Remembers the download directories used on each server.
 *
 * Transmission itself only knows the directories of torrents that still
 * exist, so once a torrent is removed its folder disappeared from the
 * suggestions. Directories used when adding or moving torrents are now kept
 * in the app's storage (per server), most recent first.
 */
import { reactive } from 'vue';
import { Preferences } from '@capacitor/preferences';
import { TransmissionRPC } from './TransmissionRPC';

const MAX_DIRS = 50;

interface ServerDirs {
  recent: Array<string>;
  last: string;
}

function normalize(dir: string): string {
  let result = (dir || "").trim();
  // Remove trailing / or \ (but keep a bare root like "/")
  while(result.length > 1 && /[/\\]$/.test(result)){
    result = result.substring(0, result.length - 1);
  }
  return result;
}

function serverKey(): string {
  const o = TransmissionRPC.options || {};
  return `downloadDirs:${o.host || ""}:${o.port || ""}${o.path || ""}`;
}

export const DownloadDirs = {
  state: reactive({
    key: "",
    recent: [] as Array<string>,
    last: ""
  }),

  async load(): Promise<void> {
    const key = serverKey();
    if(this.state.key === key) return;
    let data: ServerDirs = { recent: [], last: "" };
    try {
      const val = await Preferences.get({ key });
      if(val.value){
        data = Object.assign(data, JSON.parse(val.value));
      }
    } catch (e) {
      // Corrupt or unavailable storage: start with an empty list
    }
    this.state.key = key;
    this.state.recent = Array.isArray(data.recent) ? data.recent.filter((d) => typeof d === "string") : [];
    this.state.last = typeof data.last === "string" ? data.last : "";
  },

  save(): void {
    Preferences.set({
      key: this.state.key || serverKey(),
      value: JSON.stringify({ recent: this.state.recent, last: this.state.last })
    });
  },

  async remember(dir: string): Promise<void> {
    await this.load();
    const value = normalize(dir);
    if(!value) return;
    this.state.recent = [value, ...this.state.recent.filter((d) => d !== value)].slice(0, MAX_DIRS);
    this.state.last = value;
    this.save();
  },

  async forget(dir: string): Promise<void> {
    await this.load();
    const value = normalize(dir);
    this.state.recent = this.state.recent.filter((d) => d !== value);
    if(this.state.last === value) this.state.last = "";
    this.save();
  },

  /**
   * Remembered directories first (most recent first), then directories of
   * torrents currently on the server, then the server's default directory.
   */
  suggestions(serverDirs: Array<string> = [], defaultDir = ""): Array<string> {
    const result: Array<string> = [];
    const add = (d: string) => {
      const value = normalize(d);
      if(value && !result.includes(value)) result.push(value);
    };
    this.state.recent.forEach(add);
    (serverDirs || []).forEach(add);
    add(defaultDir);
    return result;
  },

  isRemembered(dir: string): boolean {
    return this.state.recent.includes(normalize(dir));
  }
}
