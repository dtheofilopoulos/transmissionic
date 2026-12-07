<template>
  <div class="peers-map" v-if="world">
    <svg :viewBox="`0 0 ${world.width} ${world.height}`" role="img" :aria-label="Locale.peersMap">
      <path v-for="(d, code) in world.countries" :key="code" :d="d"
        :class="{ land: true, has: !!counts[code] }"
        :style="counts[code] ? { fillOpacity: shade(counts[code]) } : undefined">
        <title v-if="counts[code]">{{ countryName(code) }}: {{ counts[code] }}</title>
      </path>
    </svg>
    <div class="peers-top" v-if="top.length">
      <span v-for="c in top" :key="c.code" class="peers-country">
        <img class="flag" :src="`./assets/flags/${c.code}.svg`" alt="">
        {{ countryName(c.code) }}
        <b>{{ c.count }}</b>
      </span>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { Locale } from "../../services/Locale";
import { Utils } from "../../services/Utils";
import { UserSettings } from "../../services/UserSettings";

let worldCache: Record<string, any> | null = null;
let regionNames: any = null;

export default defineComponent({
  props: ['peers'],
  data() {
    return { world: worldCache, counts: {} as Record<string, number>, signature: "" }
  },
  setup() {
    return { Locale }
  },
  computed: {
    top(): Array<{code: string, count: number}> {
      return Object.entries(this.counts)
        .map(([code, count]) => ({ code, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);
    },
    max(): number {
      return Math.max(1, ...Object.values(this.counts));
    }
  },
  async created() {
    try {
      regionNames = regionNames || new Intl.DisplayNames([UserSettings.getLanguage()], { type: 'region' });
    } catch { regionNames = null; }
    if(!worldCache){
      try {
        worldCache = await (await fetch("./assets/world.json")).json();
      } catch { worldCache = null; }
    }
    this.world = worldCache;
    this.update();
  },
  watch: {
    peers() { this.update(); }
  },
  methods: {
    // Countries are looked up per address (cached), only when the set of peers changes
    async update() {
      const addresses = (this.peers || []).map((p: any) => p.address);
      const sig = addresses.slice().sort().join(",");
      if(sig === this.signature) return;
      this.signature = sig;
      const results = await Promise.all(addresses.map((a: string) => Utils.ipToCountry(a).catch(() => null)));
      if(sig !== this.signature) return;
      const counts: Record<string, number> = {};
      for(const r of results){
        const code = r && r.country ? String(r.country).toUpperCase() : null;
        if(code) counts[code] = (counts[code] || 0) + 1;
      }
      this.counts = counts;
    },
    shade(n: number): string {
      return (0.35 + 0.65 * Math.sqrt(n / this.max)).toFixed(2);
    },
    countryName(code: string): string {
      try { return regionNames ? regionNames.of(code) : code; } catch { return code; }
    }
  }
})
</script>
