<template>
  <div class="spg" v-if="points.length > 2" role="img" :aria-label="label">
    <div class="spg-head">
      <span class="spg-title">{{ T.title || 'Speed, last few minutes' }}</span>
      <span class="spg-legend"><i class="d"></i>{{ fmt(last[1]) }}<i class="u"></i>{{ fmt(last[2]) }}</span>
    </div>
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" aria-hidden="true">
      <line :x1="0" :x2="W" :y1="H / 2" :y2="H / 2" class="grid"></line>
      <polyline :points="line(1)" class="d"></polyline>
      <polyline :points="line(2)" class="u"></polyline>
    </svg>
    <div class="spg-axis"><span>{{ fmt(max) }}</span><span>{{ span }}</span></div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { Locale } from '../../services/Locale';
import { Utils } from '../../services/Utils';
import { SpeedHistory } from '../../services/SpeedHistory';

export default defineComponent({
  props: ['id'],
  data() { return { W: 300, H: 60 } },
  computed: {
    T(): Record<string, string> { return (Locale as any).speedGraph || {}; },
    points(): Array<[number, number, number]> { return (SpeedHistory.series[this.id] || []) as any; },
    last(): [number, number, number] { return this.points[this.points.length - 1]; },
    max(): number { return Math.max(1, ...this.points.map((p) => Math.max(p[1], p[2]))); },
    span(): string {
      const ms = this.points[this.points.length - 1][0] - this.points[0][0];
      return Math.max(1, Math.round(ms / 60000)) + ' min';
    },
    label(): string { return (this.T.title || 'Speed') + ': ↓ ' + this.fmt(this.last[1]) + ', ↑ ' + this.fmt(this.last[2]); },
  },
  methods: {
    fmt(b: number): string { return (Utils.formatBytes(b, 1, true) as string) || '0'; },
    line(k: number): string {
      const p = this.points, t0 = p[0][0], t1 = p[p.length - 1][0] || t0 + 1;
      return p.map((x) => `${((x[0] - t0) / Math.max(1, t1 - t0) * this.W).toFixed(1)},${(this.H - 2 - (x[k] / this.max) * (this.H - 4)).toFixed(1)}`).join(' ');
    },
  },
});
</script>
