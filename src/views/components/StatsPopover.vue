<template>
  <ion-list id="stats" lines="none">
    <ion-item id="title">
      {{Locale.statistics}}
    </ion-item>
    <canvas ref="canvas" width="308" height="150"></canvas>
    <ion-item>
      <table aria-describedby="title">
        <tr>
          <th scope="col"></th>
          <th scope="col">{{Locale.current}}</th>
          <th scope="col">{{Locale.total}}</th>
        </tr>
        <tr>
          <td>{{Locale.downloaded}}</td>
          <td>{{Utils.formatBytes(sessionStats["current-stats"].downloadedBytes,1)}}</td>
          <td>{{Utils.formatBytes(sessionStats["cumulative-stats"].downloadedBytes,1)}}</td>
        </tr>
        <tr>
          <td>{{Locale.uploaded}}</td>
          <td>{{Utils.formatBytes(sessionStats["current-stats"].uploadedBytes,1)}}</td>
          <td>{{Utils.formatBytes(sessionStats["cumulative-stats"].uploadedBytes,1)}}</td>
        </tr>
        <tr>
          <td>{{Locale.duration}}</td>
          <td>{{Utils.durationToString(sessionStats["current-stats"].secondsActive*1000)}}</td>
          <td>{{Utils.durationToString(sessionStats["cumulative-stats"].secondsActive*1000)}}</td>
        </tr>
      </table>
    </ion-item>
    <ion-item v-if="disk.free >= 0" class="stats-disk" lines="none">
      <div class="disk">
        <div>{{ Locale.formatString((Locale as any).diskFree || '{0} free', Utils.formatBytes(disk.free,1)) }}<template v-if="disk.needed > 0"> · {{ Locale.formatString((Locale as any).stillToDownload || '{0} still to download', Utils.formatBytes(disk.needed,1)) }}</template></div>
        <div v-if="disk.needed > disk.free" class="disk-warn">{{ (Locale as any).diskWontFit || 'Not enough space for the downloads under way' }}</div>
        <div v-else-if="disk.daysLeft >= 0" class="disk-note">{{ forecast }}</div>
      </div>
    </ion-item>
    <ion-item v-if="usage" button :detail="true" @click="openUsage()" class="stats-usage">
      {{ (Locale as any).usage?.open || 'Usage by day and month' }}
    </ion-item>
  </ion-list>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { 
  IonList,
  IonItem,
  popoverController,
} from '@ionic/vue';
import {
  arrowDownOutline,
  arrowUpOutline,
} from 'ionicons/icons';
import { Locale } from "../../services/Locale";
import { Emitter } from "../../services/Emitter";
import { vpnHas } from "../../services/Vpn";
import { Utils } from "../../services/Utils";
import { TransmissionRPC } from '../../services/TransmissionRPC';
import { Disk } from '../../services/Disk';
import type { Chart as ChartT } from "chart.js";

// The chart library is loaded the first time the statistics are opened, not
// with the app; only what a line chart with a legend and tooltips needs.
let ChartLib: Promise<typeof ChartT> | null = null;
function loadChart(): Promise<typeof ChartT> {
  if (!ChartLib) {
    ChartLib = import(/* webpackChunkName: "chart" */ "chart.js").then((m) => {
      m.Chart.register(m.LineController, m.LineElement, m.PointElement, m.LinearScale, m.CategoryScale, m.Filler, m.Legend, m.Tooltip);
      return m.Chart;
    });
    ChartLib.catch(() => { ChartLib = null; });
  }
  return ChartLib;
}

let chart: ChartT | null = null;
let drawInterval: any;
let open = false;

// Theme-aware chart styling, read from the app's CSS variables.
const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
const withAlpha = (color: string, alpha: number) =>
  color.startsWith('#') && color.length === 7
    ? color + Math.round(alpha * 255).toString(16).padStart(2, '0')
    : color;

const chartOptions: Record<string, any> = {
  responsive: false,
  plugins: {
    legend: {
      position: "bottom" as any,
      labels: {
        usePointStyle: true,
        pointStyle: 'circle',
        boxWidth: 6,
        boxHeight: 6,
        padding: 16,
      }
    },
    tooltip: {
      callbacks: {
        label: function(context: Record<string,any>): string {
          return Utils.formatBytes(context.raw,1,true) as string;
        }
      }
    },
  },
  elements: {
    line: {
      borderWidth: 2,
      fill:true
    },
    point: {
      radius: 0
    }
  },
  animation: {
    duration: 0
  },
  scales: {
    x: {
      ticks: {
        autoSkip: false,
        maxRotation: 0,
        minRotation: 0
      },
      grid: {
        display: false,
      },
      border: { display: false },
    },
    y: {
      beginAtZero: true,
      // Keep an idle graph readable: without a floor every tick rounds to "0 b/s".
      suggestedMax: 1000,
      border: { display: false },
      ticks: {
        maxTicksLimit: 4,
        padding: 8,
        callback: function(value: string|number) {
          return Utils.formatBytes(parseInt(value.toString()),1,true) as string|number;
        }
      }
    }
  }   
};

export default defineComponent({
  name: 'OrderPopover',
  components: {
    IonList,
    IonItem,
  },
  computed: {
    usage(): boolean { return vpnHas('usage'); },
    disk() { return Disk.state; },
    // "Full in about 9 days at this rate (12 GB a day)"
    forecast(): string {
      const d = Disk.state.daysLeft;
      const when = d < 1 ? ((Locale as any).lessThanADay || 'less than a day') : d > 365 ? ((Locale as any).overAYear || 'over a year') : Math.round(d) + ' ' + ((Locale as any).daysWord || 'days');
      return Locale.formatString((Locale as any).diskForecast || 'Full in about {0} at this rate ({1} a day)', when, Utils.formatBytes(Disk.state.perDay,1) as string) as string;
    },
  },
  data() {
    return {
      data: {
        labels: this.labels(),
        datasets: [
          {
            label: Locale.download,
            data: this.dataset1(),
            borderColor: "rgb(47,223,117)",
            backgroundColor: "rgba(47,223,117,.15)"
          },
          {
            label: Locale.upload || Locale.seed,
            data: this.dataset2(),
            borderColor: "rgb(66,140,255)",
            backgroundColor: "rgba(66,140,255,.15)"
          }
        ]
      },
      sessionStats:TransmissionRPC.sessionStats
    }
  },
  setup() {
    Utils.pushState();

    return {
      Locale,
      Utils,
      arrowDownOutline,
      arrowUpOutline,
    };
  },
  created() {
    open = true;
    this.$nextTick(() => this.setDrawInterval());
  },
  beforeUnmount() {
    open = false;
    clearInterval(drawInterval);
    chart?.destroy();
    chart = null;
  },
  methods: {
    openUsage() { popoverController.dismiss(); Emitter.emit('open-tool', 'usage'); },
    async setDrawInterval() {
      let Chart: typeof ChartT;
      try { Chart = await loadChart(); } catch (e) { return; }
      if (!open || !this.$refs.canvas) return; // closed while it loaded
      const canvas = this.$refs.canvas as HTMLCanvasElement;
      const muted = cssVar('--ion-color-medium', '#8a94a8');
      const hairline = cssVar('--app-hairline', '#222d45');
      const down = cssVar('--ion-color-success', '#2fdf75');
      const up = cssVar('--ion-color-primary', '#428cff');
      this.data.datasets[0].borderColor = down;
      this.data.datasets[0].backgroundColor = withAlpha(down, 0.15);
      this.data.datasets[1].borderColor = up;
      this.data.datasets[1].backgroundColor = withAlpha(up, 0.15);
      Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
      Chart.defaults.font.size = 12;
      Chart.defaults.color = muted;
      chartOptions.scales.y.grid = { color: hairline };
      chart = new Chart(canvas, {type: 'line',options:chartOptions,data:this.data});
      drawInterval = setInterval(() => this.updateData(),10000);
    },
    updateData() {
      this.data.labels = this.labels();
      this.data.datasets[0].data = this.dataset1();
      this.data.datasets[1].data = this.dataset2();
      this.sessionStats = TransmissionRPC.sessionStats;
      chart?.update();
    },
    dataset1(): any {
      return TransmissionRPC.statsHistory.map((values) => values[0] as number);
    },
    dataset2(): any {
      return TransmissionRPC.statsHistory.map((values) => values[1] as number);
    },
    labels() {
      const result=[];
      for (let i = 0; i < TransmissionRPC.statsHistory.length; i++) {
        if(i===0){
          const start = (Date.now()/1000)-(TransmissionRPC.statsHistory.length*10);
          result.push(Utils.secondsToDate(start, false, true));
        }
        else if(i===TransmissionRPC.statsHistory.length-1){
          result.push(Utils.secondsToDate(Date.now()/1000, false, true));
        }
        else {
          result.push("");
        }
      }
      return result;
    }
  }
});
</script>

<style scoped>
#stats {
  padding: var(--s4);
}
.disk {
  width: 100%;
  font-size: var(--t-meta, 13px);
  line-height: 1.45;
  padding: 4px 0;
}
.disk-note { color: var(--ion-color-medium); }
.disk-warn { color: var(--ion-color-danger); font-weight: 600; }
#title {
  --padding-start: 0;
  --inner-padding-end: 0;
  --min-height: 0;
  font-size: var(--t-title);
  font-weight: 600;
  margin-bottom: var(--s3);
}
canvas {
  display: block;
  margin: 0 0 var(--s3);
}
#stats ion-item {
  --padding-start: 0;
  --inner-padding-end: 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--t-meta);
  font-variant-numeric: tabular-nums;
}
th {
  font-size: var(--t-label);
  font-weight: 600;
  color: var(--ion-color-medium);
  padding: 0 0 var(--s2);
  text-align: right;
}
td {
  padding: var(--s1) 0;
  text-align: right;
  white-space: nowrap;
}
td + td, th + th {
  padding-left: var(--s4);
}
tr td:first-child {
  text-align: left;
  color: var(--ion-color-medium);
}
</style>