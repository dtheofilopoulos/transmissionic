import { reactive } from 'vue';
import { TransmissionRPC } from './TransmissionRPC';

// The download folder: how much is free, how much the unfinished downloads
// still need, and (from Transmissionist, which notes the free space every
// hour) how long it lasts at the rate it has been filling.

export const Disk = {
  state: reactive({
    free: -1,       // bytes, -1 unknown
    needed: 0,      // what the unfinished, not paused downloads still need
    perDay: 0,      // bytes a day over the last week (Transmissionist)
    daysLeft: -1,   // at that rate; -1 not known yet
  }),
  fetchedAt: 0,

  /** After each list: what's still to download, and the free space. */
  update(list: any[]) {
    let need = 0;
    for (const t of list) {
      if (t.status === 0 || !(t.percentDone < 1)) continue; // paused or done
      need += Math.max(0, (Number(t.sizeWhenDone) || 0) * (1 - (Number(t.percentDone) || 0)));
    }
    this.state.needed = need;
    const f = TransmissionRPC.sessionArguments && TransmissionRPC.sessionArguments['download-dir-free-space'];
    if (typeof f === 'number' && f >= 0) this.state.free = f;
    if (Date.now() - this.fetchedAt > 30 * 60e3 && TransmissionRPC.sameOriginRpc()) {
      this.fetchedAt = Date.now();
      fetch('/transmissionist/api/disk', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j) return;
          this.state.perDay = Number(j.perDay) || 0;
          this.state.daysLeft = typeof j.daysLeft === 'number' ? j.daysLeft : -1;
        })
        .catch(() => undefined);
    }
  },

  /** The unfinished downloads won't fit in what's free. */
  short(): boolean {
    return this.state.free >= 0 && this.state.needed > this.state.free;
  },
};
