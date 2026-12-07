<template>
  <div class="piece-map" v-if="buckets.length">
    <svg :viewBox="`0 0 ${size} ${size}`" :width="size" :height="size" role="img"
      :aria-label="Locale.formatString(Locale.piecesHave, have, count)">
      <!-- Each segment is one slice of the torrent: solid when complete,
           tinted by how much of it is in, warm when pieces just arrived. -->
      <path v-for="(b, i) in buckets" :key="i" :d="b.d"
        :class="{ seg: true, done: b.f>=1, partial: b.f>0 && b.f<1, empty: b.f==0, arriving: b.arriving }"
        :style="b.f>0 && b.f<1 ? { fillOpacity: (0.25 + 0.6*b.f).toFixed(2) } : undefined"></path>
      <text :x="size/2" :y="size/2" class="pct" text-anchor="middle" dominant-baseline="central">{{ pct }}</text>
    </svg>
    <div class="piece-meta">
      <div class="piece-title">{{ Locale.pieces }}</div>
      <div class="piece-count">{{ Locale.formatString(Locale.piecesHave, have.toLocaleString(), count.toLocaleString()) }}</div>
      <div class="piece-legend">
        <span><i class="done"></i>{{ Locale.pieceDone }}</span>
        <span><i class="arriving"></i>{{ Locale.pieceArriving }}</span>
        <span><i class="empty"></i>{{ Locale.pieceMissing }}</span>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { Locale } from "../../services/Locale";

const SIZE = 112, R2 = 54, R1 = 42, GAP = 1.6; // px; gap is measured on the outer edge

function arc(r1: number, r2: number, a0: number, a1: number): string {
  const c = SIZE / 2, rad = (a: number) => (a - 90) * Math.PI / 180;
  const p = (r: number, a: number) => `${(c + r*Math.cos(rad(a))).toFixed(2)},${(c + r*Math.sin(rad(a))).toFixed(2)}`;
  // same gap width at both edges, like the logo's pieces
  const g2 = (GAP/2) / (2*Math.PI*r2) * 360, g1 = (GAP/2) / (2*Math.PI*r1) * 360;
  const large = (a1 - a0) > 180 ? 1 : 0;
  return `M${p(r2, a0+g2)} A${r2},${r2} 0 ${large} 1 ${p(r2, a1-g2)} L${p(r1, a1-g1)} A${r1},${r1} 0 ${large} 0 ${p(r1, a0+g1)}Z`;
}

export default defineComponent({
  // pieces: Transmission's base64 bitfield; count: pieceCount
  props: ['pieces', 'count', 'percentDone'],
  data() {
    return { prev: [] as number[], arrived: [] as boolean[], timers: [] as any[] }
  },
  setup() {
    return { Locale, size: SIZE }
  },
  computed: {
    bits(): Uint8Array|null {
      if(!this.pieces) return null;
      try {
        const s = atob(this.pieces), b = new Uint8Array(s.length);
        for(let i=0; i<s.length; i++) b[i] = s.charCodeAt(i);
        return b;
      }
      catch { return null; }
    },
    // How many of each slice's pieces are in
    filled(): number[] {
      const b = this.bits, n = this.count|0;
      if(!b || n<=0) return [];
      const k = Math.min(n, 72), out = new Array(k).fill(0);
      for(let i=0; i<n; i++){
        if(b[i>>3] & (0x80 >> (i&7))) out[Math.floor(i*k/n)]++;
      }
      return out;
    },
    have(): number {
      return this.filled.reduce((a, x) => a + x, 0);
    },
    buckets(): Array<{d: string, f: number, arriving: boolean}> {
      const n = this.count|0, k = this.filled.length;
      return this.filled.map((got, j) => {
        const size = Math.floor((j+1)*n/k) - Math.floor(j*n/k);
        return { d: arc(R1, R2, j*360/k, (j+1)*360/k), f: size ? got/size : 0, arriving: !!this.arrived[j] };
      });
    },
    pct(): string {
      const p = this.percentDone ?? (this.count ? this.have/this.count : 0);
      return Math.floor(p*1000)/10 + "%";
    }
  },
  beforeUnmount() {
    this.timers.forEach((t) => clearTimeout(t));
  },
  watch: {
    // Slices that gained pieces since the last refresh glow warm until the next
    filled: {
      immediate: true,
      handler(now: number[]) {
      if(this.prev.length==now.length){
        now.forEach((x, i) => {
          if(x > this.prev[i]){
            this.arrived[i] = true;
            clearTimeout(this.timers[i]);
            this.timers[i] = setTimeout(() => { this.arrived[i] = false }, 4000);
          }
        });
      }
      else {
        this.arrived = now.map(() => false);
      }
      this.prev = now.slice();
      }
    }
  }
})
</script>
