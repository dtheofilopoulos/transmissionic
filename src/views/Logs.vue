<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title || 'Logs' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="load()" :disabled="busy" :aria-label="T.refresh || 'Refresh'" :title="T.refresh || 'Refresh'">
            <ion-icon slot="icon-only" :icon="refreshOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment mode="md" :value="src" @ionChange="pick($event.detail.value)">
          <ion-segment-button value="helper"><ion-label>{{ T.helper || 'VPN helper' }}</ion-label></ion-segment-button>
          <ion-segment-button value="transmission"><ion-label>Transmission</ion-label></ion-segment-button>
          <ion-segment-button v-if="hasStops" value="stops"><ion-label>{{ T.stops || 'Package stops' }}</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar v-model="filter" :placeholder="T.filter || 'Filter'" :debounce="100"></ion-searchbar>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding" ref="content">
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-else-if="loaded && !shown.length" class="small ion-padding-horizontal rss-help">{{ T.empty || 'Nothing logged.' }}</p>
      <pre class="log-view" v-if="shown.length" tabindex="0" :aria-label="T.title || 'Logs'"><span v-for="(l, i) in shown" :key="i" :class="lineClass(l)">{{ l }}
</span></pre>
      <p class="small ion-padding-horizontal rss-help">{{ T.note || 'Newest at the bottom; refreshes every 5 seconds while open.' }}</p>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonSegment, IonSegmentButton, IonLabel, IonSearchbar,
} from '@ionic/vue';
import { refreshOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { vpnRequest, vpnHas } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonSegment, IonSegmentButton, IonLabel, IonSearchbar },
  data() {
    return { src: 'helper', lines: [] as string[], filter: '', error: '', busy: false, loaded: false, timer: 0, stuck: true }
  },
  setup() { return { Locale, refreshOutline } },
  computed: {
    hasStops(): boolean { return vpnHas('stop-log'); },
    T(): Record<string, string> { return (Locale as any).logs || {}; },
    shown(): string[] {
      const f = this.filter.trim().toLowerCase();
      return f ? this.lines.filter((l) => l.toLowerCase().includes(f)) : this.lines;
    },
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    this.load();
    // Only while the page is open and visible.
    this.timer = window.setInterval(() => { if (document.visibilityState === 'visible') this.load(true); }, 5000);
  },
  unmounted() { clearInterval(this.timer); },
  methods: {
    close() { modalController.dismiss(); },
    pick(v: any) { this.src = String(v); this.lines = []; this.loaded = false; this.load(); },
    lineClass(l: string) {
      const s = l.toLowerCase();
      return /error|couldn't|failed|refused|lost/.test(s) ? 'log-bad' : /warn|stuck|no answer/.test(s) ? 'log-warn' : '';
    },
    async load(quiet = false) {
      if (this.busy) return;
      this.busy = true;
      try {
        const el: any = await (this.$refs.content as any)?.$el?.getScrollElement?.();
        const atEnd = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        const r = await vpnRequest('/vpn/logs?src=' + this.src, undefined, 15000);
        this.lines = r.lines || [];
        this.error = '';
        this.loaded = true;
        if (atEnd || !quiet) this.$nextTick(() => (this.$refs.content as any)?.$el?.scrollToBottom?.(0));
      } catch (e: any) {
        if (!quiet) this.error = e?.message || String(e);
      } finally { this.busy = false; }
    },
  },
});
</script>
