import { reactive } from 'vue';

// What each torrent is, from Radarr/Sonarr through Transmissionist: the
// movie or episode, its poster, and Jellyfin's port when it runs on the NAS.
// Asked for the rows on screen, a batch at a time; kept on this device so
// the list shows them at once next time.

export interface MediaInfo {
  kind: 'movie' | 'episode' | 'series';
  title: string;
  year?: number;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  poster?: string;
}

const KEY = 'transmissionist.media';
const state = reactive({
  items: {} as Record<string, MediaInfo | null>,
  jellyfin: 0,
  off: false, // Radarr and Sonarr aren't set up in Transmissionist
});
const askedAt: Record<string, number> = {};
const tries: Record<string, number> = {}; // re-asked when left out of an answer (Radarr/Sonarr busy or down)
let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let unavailable = false;

try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved && saved.items) { state.items = saved.items; state.jellyfin = saved.jellyfin || 0; }
} catch (e) { /* nothing kept */ }

function save() {
  try {
    const keys = Object.keys(state.items);
    // At most 3000 kept: the oldest go first.
    const items: Record<string, MediaInfo | null> = {};
    for (const k of keys.slice(-3000)) items[k] = state.items[k];
    localStorage.setItem(KEY, JSON.stringify({ items, jellyfin: state.jellyfin }));
  } catch (e) { /* storage full or off */ }
}

async function flush() {
  timer = undefined;
  const batch = [...queue].slice(0, 100);
  queue = new Set([...queue].slice(100));
  if (batch.length === 0) return;
  try {
    const r = await fetch('/transmissionist/api/media?h=' + batch.join(','), { credentials: 'same-origin', cache: 'no-store' });
    if (r.status === 404 || r.status === 401) { unavailable = r.status === 404; return; }
    if (!r.ok) return;
    const j = await r.json();
    state.off = !!j.off;
    state.jellyfin = Number(j.jellyfin) || 0;
    for (const [h, v] of Object.entries(j.items || {})) state.items[h] = v as MediaInfo | null;
    // Not answered this time (the NAS looks up only a few older ones per
    // request): asked again in the next batch.
    for (const h of batch) if (!(h in (j.items || {})) && (tries[h] = (tries[h] || 0) + 1) <= 20) queue.add(h);
    save();
  } catch (e) { /* offline: asked again later */ }
  if (queue.size) timer = setTimeout(flush, 1500);
}

export const Media = {
  state,

  /** What this torrent is, when known (asks for it otherwise). */
  get(hash?: string): MediaInfo | null {
    if (!hash || unavailable || state.off) return null;
    const h = hash.toLowerCase();
    const v = state.items[h];
    // Unknown ones asked again after an hour (Radarr may have grabbed it since).
    const again = v === undefined || (v === null && Date.now() - (askedAt[h] || 0) > 3600e3);
    if (again && Date.now() - (askedAt[h] || 0) > 60e3) {
      askedAt[h] = Date.now();
      queue.add(h);
      if (!timer) timer = setTimeout(flush, 250);
    }
    return v || null;
  },

  /** "The Simpsons · S38E11 · Pilot", "Arrival (2016)". */
  label(m: MediaInfo): string {
    if (m.kind === 'movie') return m.year ? `${m.title} (${m.year})` : m.title;
    if (m.kind === 'episode' && m.season != null && m.episode != null) {
      const se = `S${String(m.season).padStart(2, '0')}E${String(m.episode).padStart(2, '0')}`;
      return `${m.title} · ${se}` + (m.episodeTitle ? ` · ${m.episodeTitle}` : '');
    }
    return m.title;
  },

  /** Jellyfin's search for this title, on the NAS's address. */
  jellyfinURL(m: MediaInfo): string | null {
    if (!state.jellyfin) return null;
    const q = m.kind === 'episode' && m.episodeTitle ? m.episodeTitle : m.title;
    return `http://${location.hostname}:${state.jellyfin}/web/#/search.html?query=${encodeURIComponent(q)}`;
  },
};
