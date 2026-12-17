// Live updates from Transmissionist: instead of asking Transmission for the
// list every few seconds, the app keeps one stream open and Transmissionist
// sends only the torrents that changed (in the shape of Transmission's own
// "recently active" answer). Used when Transmission is reached through
// Transmissionist on the page's own address; anywhere else (or if the stream
// fails) the app simply goes on asking as before.

type Changes = { torrents: Record<string, any>[]; removed: number[] };

let source: EventSource | null = null;
let lastWord = 0;
let unavailable = false; // this Transmissionist has no live feed (an older one)

export const Live = {
  /** Open and answering lately: the app can skip its own asking. */
  healthy(): boolean {
    return !!source && source.readyState === EventSource.OPEN && Date.now() - lastWord < 40000;
  },

  stop() {
    if (source) source.close();
    source = null;
  },

  /** Start (again) with these fields, every `every` seconds at most. */
  start(fields: string[], every: number, on: {
    changes: (c: Changes) => void;   // merge into the list
    resync: () => void;              // fetch the whole list (something was missed)
    trouble: (msg: string) => void;  // Transmission isn't answering Transmissionist
  }) {
    this.stop();
    if (unavailable || typeof EventSource === 'undefined') return;
    const url = '/transmissionist/api/live?every=' + Math.max(1, Math.round(every)) + '&fields=' + encodeURIComponent(fields.join(','));
    let opened = false;
    const es = new EventSource(url, { withCredentials: true });
    source = es;
    es.onopen = () => {
      lastWord = Date.now();
      // Opened again after a break: what changed meanwhile is fetched once.
      if (opened) on.resync();
      opened = true;
    };
    es.onmessage = (ev) => {
      lastWord = Date.now();
      try {
        const c = JSON.parse(ev.data) as Changes;
        if (Array.isArray(c.torrents) && Array.isArray(c.removed)) on.changes(c);
      } catch (e) { /* not ours */ }
    };
    es.addEventListener('resync', () => { lastWord = Date.now(); on.resync(); });
    es.addEventListener('trouble', (ev: MessageEvent) => {
      lastWord = Date.now();
      try { on.trouble(JSON.parse(ev.data).error || ''); } catch (e) { on.trouble(''); }
    });
    es.addEventListener('back', () => { lastWord = Date.now(); on.resync(); });
    es.addEventListener('busy', () => { es.close(); if (source === es) source = null; });
    es.onerror = () => {
      // Never opened: no live feed here (404, an older Transmissionist, or
      // not signed in) — the app goes on asking as before.
      if (!opened && es.readyState === EventSource.CLOSED) {
        unavailable = true;
        if (source === es) source = null;
      }
      // Otherwise the browser opens it again by itself.
    };
  },
};
