<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title }}</ion-title>
      </ion-toolbar>
      <ion-toolbar v-if="sources.length > 1">
        <ion-segment mode="md" :value="source" @ionChange="pick($event.detail.value)">
          <ion-segment-button v-for="s in sources" :key="s" :value="s">
            <ion-label>{{ srcLabel(s) }}</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar ref="box" v-model="query" :placeholder="placeholder" :debounce="0" @keyup.enter="run()" @ionClear="results = null" inputmode="search" enterkeyhint="search"></ion-searchbar>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <p v-if="busy" class="small ion-padding-horizontal rss-help">{{ T.searching }}</p>
      <p v-else-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-else-if="results && !results.length" class="small ion-padding-horizontal rss-help">{{ T.noResults }}</p>
      <p v-else-if="!results" class="small ion-padding-horizontal rss-help">{{ hint }}</p>

      <!-- Torrents from Prowlarr or Jackett -->
      <ion-list v-if="source == 'torrents' && results && results.length">
        <ion-item v-for="(r, i) in results" :key="i" button :detail="false" @click="add(r)" :disabled="added[i] || adding === i">
          <ion-label class="th-label">
            <div class="th-host ion-text-wrap search-title">{{ r.title }}</div>
            <div class="th-meta">
              <span class="search-seeds" :class="{ none: !r.seeders }">▲ {{ r.seeders }}</span>
              · {{ size(r.size) }} · {{ r.indexer }}<template v-if="r.date"> · {{ day(r.date) }}</template>
            </div>
          </ion-label>
          <ion-icon slot="end" :icon="added[i] ? checkmarkCircle : addCircleOutline" :color="added[i] ? 'success' : 'primary'"></ion-icon>
        </ion-item>
      </ion-list>

      <!-- Movies from Radarr, series from Sonarr -->
      <ion-list v-if="source != 'torrents' && results && results.length" class="arr-list">
        <ion-item v-for="(r, i) in results" :key="r.id" button :detail="false" @click="addArr(r, i)" :disabled="adding === i"
          :aria-label="r.title + (r.year ? ' (' + r.year + ')' : '') + ', ' + arrState(r, i)">
          <div slot="start" class="arr-poster" aria-hidden="true">
            <img v-if="r.poster" :src="r.poster" alt="" loading="lazy" referrerpolicy="no-referrer" @error="r.poster = ''">
            <ion-icon v-else :icon="source == 'movies' ? filmOutline : tvOutline"></ion-icon>
          </div>
          <ion-label class="th-label">
            <div class="th-host ion-text-wrap search-title">{{ r.title }}<span v-if="r.year" class="arr-year"> ({{ r.year }})</span></div>
            <div class="th-meta">{{ arrMeta(r) }}</div>
            <div v-if="r.overview" class="arr-overview">{{ r.overview }}</div>
            <div class="arr-state" :class="arrClass(r, i)">{{ arrState(r, i) }}</div>
          </ion-label>
          <ion-icon slot="end" :icon="arrIcon(r, i)" :color="done[i] || r.downloaded ? 'success' : 'primary'"></ion-icon>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController,
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonIcon, IonSearchbar,
  IonContent, IonList, IonItem, IonLabel, IonSegment, IonSegmentButton,
} from '@ionic/vue';
import { addCircleOutline, checkmarkCircle, refreshCircleOutline, filmOutline, tvOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { vpnRequest } from "../services/Vpn";

const LAST = 'transmissionic-search-source';

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonIcon, IonSearchbar, IonContent, IonList, IonItem, IonLabel, IonSegment, IonSegmentButton },
  data() {
    return {
      query: '', results: null as any[] | null, busy: false, runId: 0, error: '',
      added: {} as Record<number, boolean>, done: {} as Record<number, string>, adding: -1,
      sources: [] as string[], source: 'torrents', kind: '',
    }
  },
  setup() { return { Locale, addCircleOutline, checkmarkCircle, refreshCircleOutline, filmOutline, tvOutline } },
  computed: {
    T(): Record<string, string> { return (Locale as any).indexerSearch || {}; },
    placeholder(): string {
      return this.source == 'movies' ? (this.T.moviePlaceholder || 'Search movies')
        : this.source == 'tv' ? (this.T.tvPlaceholder || 'Search TV shows') : this.T.placeholder;
    },
    hint(): string {
      if (!this.sources.length) return this.T.setup || 'Set up search in Settings → Sorting & cleanup.';
      return this.source == 'movies' ? (this.T.movieHint || '')
        : this.source == 'tv' ? (this.T.tvHint || '') : Locale.formatString(this.T.hintKind || 'Search {0}, then tap a result to add it.', this.kind || 'your indexers') as string;
    },
  },
  async mounted() {
    Utils.customScrollbar(this.$refs.content);
    try {
      const v = await vpnRequest('/vpn/auto');
      const c = v.config || {};
      const s: string[] = [];
      if (c.search_kind && c.search_url && v.search_key) s.push('torrents');
      this.kind = c.search_kind == 'jackett' ? 'Jackett' : c.search_kind == 'prowlarr' ? 'Prowlarr' : '';
      if (c.radarr_url && v.radarr_key) s.push('movies');
      if (c.sonarr_url && v.sonarr_key) s.push('tv');
      this.sources = s;
      let last = '';
      try { last = localStorage.getItem(LAST) || ''; } catch (e) { /* private mode */ }
      this.source = s.includes(last) ? last : (s[0] || 'torrents');
    } catch (e) { this.sources = ['torrents']; }
    setTimeout(() => (this.$refs.box as any)?.$el?.setFocus?.(), 300);
  },
  methods: {
    close() { modalController.dismiss(); },
    srcLabel(s: string) {
      return s == 'movies' ? (this.T.movies || 'Movies') : s == 'tv' ? (this.T.tv || 'TV') : (this.T.torrents || 'Torrents');
    },
    pick(s: any) {
      if (s == this.source) return;
      this.source = String(s);
      try { localStorage.setItem(LAST, this.source); } catch (e) { /* private mode */ }
      this.runId++; this.busy = false; // whatever is still on its way belongs to the other tab
      this.results = null; this.error = '';
      if (this.query.trim()) this.run();
    },
    size(b: number) { return Utils.formatBytes(b) || ''; },
    day(d: string) { const t = new Date(d); return isNaN(t.getTime()) ? '' : t.toLocaleDateString(); },
    async run() {
      const q = this.query.trim();
      if (!q) return;
      // Each search has a number: an answer that arrives after the tab or
      // the words have changed is dropped, never shown under the wrong tab.
      const mine = ++this.runId, source = this.source;
      this.busy = true; this.error = ''; this.added = {}; this.done = {};
      try {
        let found: any[];
        if (source == 'torrents') {
          found = (await vpnRequest('/vpn/search', { query: q }, 70000)).results || [];
        } else {
          const app = source == 'movies' ? 'radarr' : 'sonarr';
          found = (await vpnRequest('/vpn/arr/lookup', { app, query: q }, 50000)).results || [];
        }
        if (mine == this.runId) this.results = found;
      }
      catch (e: any) { if (mine == this.runId) { this.error = e?.message || String(e); this.results = null; } }
      finally { if (mine == this.runId) this.busy = false; }
    },
    async add(r: any) {
      const i = this.results ? this.results.indexOf(r) : -1;
      this.adding = i;
      try {
        const out = await vpnRequest('/vpn/search/add', { link: r.link }, 40000);
        this.added = { ...this.added, [i]: true };
        Utils.responseToast(Locale.formatString(this.T.added, out.name || r.title) as string);
        Emitter.emit('refresh', true);
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally { this.adding = -1; }
    },
    arrMeta(r: any) {
      const parts: string[] = [];
      if (this.source == 'tv') {
        if (r.seasons) parts.push(Locale.formatString(r.seasons == 1 ? (this.T.season || '{0} season') : (this.T.seasons || '{0} seasons'), r.seasons) as string);
        if (r.network) parts.push(r.network);
      } else if (r.runtime) {
        parts.push(Math.floor(r.runtime / 60) ? `${Math.floor(r.runtime / 60)}h ${r.runtime % 60}m` : `${r.runtime}m`);
      }
      const st = (this.T as any)['status_' + r.status];
      if (st) parts.push(st);
      return parts.join(' · ');
    },
    arrState(r: any, i: number) {
      if (this.done[i] == 'added') return this.T.addedArr || 'Added: searching now';
      if (this.done[i] == 'searching') return this.T.searchingAgain || 'Searching again';
      if (r.downloaded) return this.T.downloaded || 'Downloaded';
      if (r.in_library) return this.T.inLibrary || 'In your library · tap to search again';
      return this.source == 'movies' ? (this.T.addMovie || 'Tap to add to Radarr') : (this.T.addShow || 'Tap to add to Sonarr');
    },
    arrClass(r: any, i: number) {
      return { ok: !!this.done[i] || r.downloaded, lib: r.in_library && !r.downloaded && !this.done[i] };
    },
    arrIcon(r: any, i: number) {
      if (this.done[i] || r.downloaded) return checkmarkCircle;
      return r.in_library ? refreshCircleOutline : addCircleOutline;
    },
    async addArr(r: any, i: number) {
      if (this.done[i] || this.adding >= 0) return;
      const app = this.source == 'movies' ? 'radarr' : 'sonarr';
      this.adding = i;
      try {
        const out = await vpnRequest('/vpn/arr/add', { app, id: r.id }, 50000);
        this.done = { ...this.done, [i]: out.action };
        const msg = out.action == 'added'
          ? (app == 'radarr' ? (this.T.addedToRadarr || 'Added {0} to Radarr; it is searching now') : (this.T.addedToSonarr || 'Added {0} to Sonarr; it is searching now'))
          : (this.T.searchingFor || 'Searching again for {0}');
        Utils.responseToast(Locale.formatString(msg, out.title || r.title) as string);
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally { this.adding = -1; }
    },
  },
});
</script>
