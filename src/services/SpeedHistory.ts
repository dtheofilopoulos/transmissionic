/**
 * Recent download and upload speeds per torrent, from the list's own
 * refreshes (nothing extra is asked of Transmission). Only torrents that have
 * moved data since the page opened are kept, at most 120 samples each.
 */
import { reactive } from 'vue';

const MAX = 120;
type Sample = [number, number, number]; // time, down, up (bytes/s)

export const SpeedHistory = {
  series: reactive({}) as Record<number, Sample[]>,

  record(torrents: Array<Record<string, any>>, partial: boolean): void {
    const now = Date.now();
    const seen = new Set<number>();
    for (const t of torrents) {
      if (typeof t.rateDownload !== 'number') continue;
      seen.add(t.id);
      const s = this.series[t.id];
      if (!s && !t.rateDownload && !t.rateUpload) continue;
      const list = s || (this.series[t.id] = []);
      list.push([now, t.rateDownload, t.rateUpload]);
      if (list.length > MAX) list.splice(0, list.length - MAX);
    }
    // A partial refresh only lists active torrents: the others are idle.
    for (const id of Object.keys(this.series)) {
      const n = Number(id);
      if (seen.has(n)) continue;
      const list = this.series[n];
      if (!partial) { delete this.series[n]; continue; } // removed
      list.push([now, 0, 0]);
      if (list.length > MAX) list.splice(0, list.length - MAX);
      if (list.every((x) => !x[1] && !x[2])) delete this.series[n];
    }
  },
};
