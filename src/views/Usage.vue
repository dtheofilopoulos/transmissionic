<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding usage" ref="content">
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-if="loaded && !hasData" class="small ion-padding-horizontal rss-help">{{ T.empty }}</p>
      <template v-if="hasData">
        <div class="u-tiles">
          <div class="u-tile">
            <div class="u-cap">{{ T.thisMonth }}</div>
            <div class="u-big"><span class="u-down">↓</span> {{ fmt(month.down) }}</div>
            <div class="u-big"><span class="u-up">↑</span> {{ fmt(month.up) }}</div>
          </div>
          <div class="u-tile">
            <div class="u-cap">{{ T.last30 }}</div>
            <div class="u-big"><span class="u-down">↓</span> {{ fmt(last30.down) }}</div>
            <div class="u-big"><span class="u-up">↑</span> {{ fmt(last30.up) }}</div>
          </div>
        </div>

        <h3 class="u-title">{{ T.perDay }}</h3>
        <div class="u-legend">
          <span><i class="u-sw down"></i>{{ T.downloaded }}</span>
          <span><i class="u-sw up"></i>{{ T.uploaded }}</span>
        </div>
        <div class="u-chart" role="img" :aria-label="T.perDay" @mouseleave="hover = -1">
          <div class="u-grid" aria-hidden="true"><span>{{ fmt(dayMax) }}</span><span>{{ fmt(Math.round(dayMax / 2)) }}</span><span></span></div>
          <div class="u-bars">
            <button v-for="(d, i) in recent" :key="d.date" class="u-col" :class="{ on: hover === i }"
              @mouseenter="hover = i" @focus="hover = i" @click="hover = i" :aria-label="tip(d)">
              <i class="u-bar down" :style="{ height: h(d.down) }"></i>
              <i class="u-bar up" :style="{ height: h(d.up) }"></i>
            </button>
          </div>
          <div class="u-axis" aria-hidden="true"><span>{{ short(recent[0].date) }}</span><span>{{ short(recent[recent.length - 1].date) }}</span></div>
          <div class="u-tip" v-if="hover >= 0">{{ tip(recent[hover]) }}</div>
        </div>

        <h3 class="u-title">{{ T.perMonth }}</h3>
        <ion-list>
          <ion-item v-for="m in months" :key="m.key" lines="full">
            <ion-label class="u-month">
              <div class="u-mrow"><span>{{ m.name }}</span><span class="u-num">↓ {{ fmt(m.down) }} · ↑ {{ fmt(m.up) }}</span></div>
              <div class="u-mbar"><i class="down" :style="{ width: w(m.down) }"></i></div>
              <div class="u-mbar"><i class="up" :style="{ width: w(m.up) }"></i></div>
            </ion-label>
          </ion-item>
        </ion-list>
        <p class="small ion-padding-horizontal rss-help">{{ T.note }}</p>
      </template>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { modalController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonList, IonItem, IonLabel } from '@ionic/vue';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { vpnRequest } from "../services/Vpn";

interface Day { date: string; down: number; up: number }

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonList, IonItem, IonLabel },
  data() { return { days: [] as Day[], error: '', hover: -1, loaded: false } },
  setup() { return { Locale } },
  computed: {
    T(): Record<string, string> { return (Locale as any).usage || {}; },
    recent(): Day[] { return this.days.slice(-30); },
    hasData(): boolean { return this.days.some((d) => d.down > 0 || d.up > 0); },
    dayMax(): number { return Math.max(1, ...this.recent.map((d) => Math.max(d.down, d.up))); },
    last30(): { down: number; up: number } { return this.sum(this.recent); },
    month(): { down: number; up: number } {
      const k = new Date().toISOString().slice(0, 7);
      return this.sum(this.days.filter((d) => d.date.startsWith(k)));
    },
    months(): Array<{ key: string; name: string; down: number; up: number }> {
      const by: Record<string, { down: number; up: number }> = {};
      for (const d of this.days) {
        const k = d.date.slice(0, 7);
        by[k] = by[k] || { down: 0, up: 0 };
        by[k].down += d.down; by[k].up += d.up;
      }
      // Months with traffic only (the days before counting began are empty)
      return Object.keys(by).filter((k) => by[k].down > 0 || by[k].up > 0).sort().reverse().slice(0, 12).map((k) => ({
        key: k, ...by[k],
        name: new Date(k + '-15').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      }));
    },
    monthMax(): number { return Math.max(1, ...this.months.map((m) => Math.max(m.down, m.up))); },
  },
  async mounted() {
    Utils.customScrollbar(this.$refs.content);
    try { this.days = (await vpnRequest('/vpn/usage?days=400')).days || []; }
    catch (e: any) { this.error = e?.message || String(e); }
    this.loaded = true;
  },
  methods: {
    close() { modalController.dismiss(); },
    sum(list: Day[]) { return list.reduce((a, d) => ({ down: a.down + d.down, up: a.up + d.up }), { down: 0, up: 0 }); },
    fmt(b: number) { return b >= 1 ? (Utils.formatBytes(Math.round(b), 1) || '0 B') : '0 B'; },
    // A day with traffic always shows a sliver; zero shows nothing
    h(v: number) { return v > 0 ? Math.max(2, (v / this.dayMax) * 100) + '%' : '0'; },
    w(v: number) { return v > 0 ? Math.max(1, (v / this.monthMax) * 100) + '%' : '0'; },
    short(d: string) { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); },
    tip(d: Day) {
      const day = new Date(d.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
      return `${day}: ↓ ${this.fmt(d.down)} · ↑ ${this.fmt(d.up)}`;
    },
  },
});
</script>

<style scoped>
.usage { --down: #0e9f6e; --up: #4363ee; }
body.dark .usage { --down: #2bb886; --up: #7896ff; }
.u-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3, 12px); margin: 0 0 var(--s4, 16px); }
.u-tile { border: 1px solid var(--ion-color-step-150, #e3e7ef); border-radius: 12px; padding: 12px 14px; }
.u-cap { font-size: var(--t-meta, 13px); color: var(--ion-color-medium); margin-bottom: 4px; }
.u-big { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.35; }
.u-down { color: var(--down); } .u-up { color: var(--up); }
.u-title { font-size: 13px; font-weight: 600; color: var(--ion-color-medium); margin: var(--s4, 16px) 0 var(--s2, 8px); }
.u-legend { display: flex; gap: 16px; font-size: 12px; color: var(--ion-color-medium); margin-bottom: 8px; }
.u-legend span { display: inline-flex; align-items: center; gap: 6px; }
.u-sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
.u-sw.down { background: var(--down); } .u-sw.up { background: var(--up); }
.u-chart { position: relative; padding-top: 4px; }
.u-grid { position: absolute; inset: 0 0 18px 0; display: flex; flex-direction: column; justify-content: space-between; pointer-events: none; }
.u-grid span { border-top: 1px solid var(--ion-color-step-100, #eef1f6); font-size: 10px; color: var(--ion-color-medium); padding-top: 1px; height: 0; overflow: visible; }
.u-grid span:last-child { border-top: 0; }
.u-bars { position: relative; height: 140px; display: flex; align-items: flex-end; gap: 2px; border-bottom: 1px solid var(--ion-color-step-200, #d7dce6); }
.u-col { flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; gap: 1px; background: none; border: 0; padding: 0; cursor: pointer; border-radius: 4px; }
.u-col.on, .u-col:focus-visible { background: rgba(var(--ion-color-primary-rgb), .08); outline: none; }
.u-bar { display: block; width: 40%; max-width: 6px; border-radius: 3px 3px 0 0; }
.u-bar.down { background: var(--down); } .u-bar.up { background: var(--up); }
.u-axis { display: flex; justify-content: space-between; font-size: 11px; color: var(--ion-color-medium); margin-top: 4px; }
.u-tip { margin-top: 6px; font-size: 13px; font-variant-numeric: tabular-nums; }
.u-month { margin: 8px 0 !important; }
.u-mrow { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; }
.u-num { color: var(--ion-color-medium); font-variant-numeric: tabular-nums; font-size: 13px; }
.u-mbar { height: 4px; margin-top: 4px; }
.u-mbar i { display: block; height: 100%; border-radius: 2px; }
.u-mbar i.down { background: var(--down); } .u-mbar i.up { background: var(--up); }
</style>
