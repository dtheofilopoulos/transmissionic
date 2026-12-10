<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ Locale.trackerHealth }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="load()" :aria-label="Locale.refresh" :title="Locale.refresh">
            <ion-icon slot="icon-only" :icon="refreshOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <div class="th-summary" v-if="!loading">
        <span class="th-pill ok"><i></i>{{ Locale.formatString(Locale.trackersWorking, counts.ok) }}</span>
        <span class="th-pill fail"><i></i>{{ Locale.formatString(Locale.trackersFailing, counts.fail) }}</span>
        <span class="th-pill wait"><i></i>{{ Locale.formatString(Locale.trackersWaiting, counts.wait) }}</span>
      </div>

      <ion-list v-for="group in groups" :key="group.key" v-show="group.items.length">
        <ion-list-header>
          <ion-label>{{ group.title }}</ion-label>
        </ion-list-header>
        <ion-item v-for="t in group.items" :key="t.announce">
          <span slot="start" :class="['th-dot', t.state]" aria-hidden="true"></span>
          <ion-label class="th-label">
            <div class="th-host" :title="t.announce">{{ t.host }}</div>
            <div class="th-meta">
              {{ t.torrents }} {{ LocaleController.getPlural("torrent", t.torrents) }}
              <template v-if="t.state=='ok'"> · {{ Locale.seeders }} {{ t.seeders }} · {{ Locale.leechers }} {{ t.leechers }}</template>
              <template v-else-if="t.state=='fail' && t.message"> · {{ t.message }}</template>
            </div>
          </ion-label>
        </ion-item>
      </ion-list>

      <div class="ion-padding-horizontal th-actions" v-if="counts.fail>0">
        <ion-button color="danger" fill="outline" @click="removeFailing()">
          <ion-icon slot="start" :ios="trashOutline" :md="trashOutline"></ion-icon>
          {{ Locale.removeFailingTrackers }}
        </ion-button>
        <p class="small">{{ Locale.removeFailingHelp }}</p>
      </div>

      <p v-if="!loading && trackers.length==0" class="ion-padding-horizontal small">{{ Locale.noTrackers }}</p>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController,
  alertController,
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonListHeader, IonItem, IonLabel,
} from '@ionic/vue';
import { refreshOutline, refreshSharp, trashOutline, trashSharp } from 'ionicons/icons';
import { TransmissionRPC } from "../services/TransmissionRPC";
import { Locale } from "../services/Locale";
import { LocaleController } from "../services/LocaleController";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";

interface TrackerRow {
  announce: string,
  host: string,
  state: "ok"|"fail"|"wait",
  torrents: number,
  seeders: number,
  leechers: number,
  message: string,
  // per torrent: the tracker's id in that torrent (needed to remove it)
  refs: Array<{ torrent: number, tracker: number }>
}

export default defineComponent({
  components: {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
    IonContent, IonList, IonListHeader, IonItem, IonLabel,
  },
  data() {
    return { trackers: [] as TrackerRow[], loading: true }
  },
  setup() {
    return { Locale, LocaleController, refreshOutline, refreshSharp, trashOutline, trashSharp }
  },
  computed: {
    counts(): Record<string, number> {
      const c: Record<string, number> = { ok: 0, fail: 0, wait: 0 };
      this.trackers.forEach((t) => c[t.state]++);
      return c;
    },
    groups(): Array<{key: string, title: string, items: TrackerRow[]}> {
      const by = (s: string) => this.trackers.filter((t) => t.state==s);
      return [
        { key: "fail", title: Locale.trackerFailing, items: by("fail") },
        { key: "wait", title: Locale.trackerWaiting, items: by("wait") },
        { key: "ok", title: Locale.trackerWorking, items: by("ok") },
      ];
    }
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    this.load();
  },
  methods: {
    close() {
      modalController.dismiss();
    },
    async load() {
      this.loading = true;
      let r: any;
      try { r = await TransmissionRPC.rpcCall("torrent-get", { fields: ["id", "trackerStats"] }, true, true); }
      catch (e: any) { this.loading = false; Utils.responseToast(e?.message || ""); return; }
      const map: Record<string, TrackerRow & { okCount: number, failCount: number }> = {};
      for(const t of (r?.arguments?.torrents || [])){
        for(const s of (t.trackerStats || [])){
          const row = map[s.announce] || (map[s.announce] = {
            announce: s.announce, host: s.host || s.announce, state: "wait", torrents: 0,
            seeders: 0, leechers: 0, message: "", refs: [], okCount: 0, failCount: 0
          });
          row.torrents++;
          row.refs.push({ torrent: t.id, tracker: s.id });
          if(s.hasAnnounced && s.lastAnnounceSucceeded){
            row.okCount++;
            row.seeders = Math.max(row.seeders, s.seederCount);
            row.leechers = Math.max(row.leechers, s.leecherCount);
          }
          else if(s.hasAnnounced){
            row.failCount++;
            row.message = s.lastAnnounceResult || row.message;
          }
        }
      }
      // Working if it answered for any torrent; failing only if it never did
      this.trackers = Object.values(map).map((x) => ({
        ...x, state: (x.okCount>0 ? "ok" : x.failCount>0 ? "fail" : "wait") as TrackerRow["state"]
      })).sort((a, b) => a.host.localeCompare(b.host));
      this.loading = false;
    },
    async removeFailing() {
      const failing = this.trackers.filter((t) => t.state=="fail");
      const torrents = new Set(failing.flatMap((t) => t.refs.map((r) => r.torrent)));
      const alert = await alertController.create({
        header: Locale.removeFailingTrackers,
        message: Locale.formatString(Locale.removeFailingConfirm, failing.length, torrents.size) as string,
        buttons: [
          { text: Locale.actions.cancel, role: "cancel" },
          { text: Locale.actions.remove, role: "destructive", handler: () => { this.doRemove(failing) } }
        ]
      });
      await alert.present();
    },
    async doRemove(failing: TrackerRow[]) {
      // One request per torrent, removing all of its failing trackers at once
      const perTorrent: Record<number, number[]> = {};
      failing.forEach((t) => t.refs.forEach((r) => (perTorrent[r.torrent] = perTorrent[r.torrent] || []).push(r.tracker)));
      let ok = true;
      for(const id of Object.keys(perTorrent)){
        try {
          const res = await TransmissionRPC.rpcCall("torrent-set", { ids: [Number(id)], trackerRemove: perTorrent[Number(id)] }, true, true);
          if(res?.result!="success") ok = false;
        } catch (e) { ok = false; }
      }
      Utils.responseToast(ok ? "success" : "error");
      TransmissionRPC.invalidatePersitentData();
      Emitter.emit("refresh", true);
      this.load();
    }
  }
})
</script>
