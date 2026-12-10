<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar ref="box" v-model="query" :placeholder="T.placeholder" :debounce="0" @keyup.enter="run()" @ionClear="results = null" inputmode="search" enterkeyhint="search"></ion-searchbar>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <p v-if="busy" class="small ion-padding-horizontal rss-help">{{ T.searching }}</p>
      <p v-else-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-else-if="results && !results.length" class="small ion-padding-horizontal rss-help">{{ T.noResults }}</p>
      <p v-else-if="!results" class="small ion-padding-horizontal rss-help">{{ T.hint }}</p>

      <ion-list v-if="results && results.length">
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
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController,
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonIcon, IonSearchbar,
  IonContent, IonList, IonItem, IonLabel,
} from '@ionic/vue';
import { addCircleOutline, checkmarkCircle } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { vpnRequest } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonIcon, IonSearchbar, IonContent, IonList, IonItem, IonLabel },
  data() {
    return { query: '', results: null as any[] | null, busy: false, error: '', added: {} as Record<number, boolean>, adding: -1 }
  },
  setup() { return { Locale, addCircleOutline, checkmarkCircle } },
  computed: { T(): Record<string, string> { return (Locale as any).indexerSearch || {}; } },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    setTimeout(() => (this.$refs.box as any)?.$el?.setFocus?.(), 400);
  },
  methods: {
    close() { modalController.dismiss(); },
    size(b: number) { return Utils.formatBytes(b) || ''; },
    day(d: string) { const t = new Date(d); return isNaN(t.getTime()) ? '' : t.toLocaleDateString(); },
    async run() {
      const q = this.query.trim();
      if (!q || this.busy) return;
      this.busy = true; this.error = ''; this.added = {};
      try { this.results = (await vpnRequest('/vpn/search', { query: q }, 70000)).results || []; }
      catch (e: any) { this.error = e?.message || String(e); this.results = null; }
      finally { this.busy = false; }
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
  },
});
</script>
