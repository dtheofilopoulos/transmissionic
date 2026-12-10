<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title || 'Leftover files' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="scan()" :disabled="busy" :aria-label="T.scan || 'Scan'" :title="T.scan || 'Scan'">
            <ion-icon slot="icon-only" :icon="refreshOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding" ref="content">
      <p class="small ion-padding-horizontal rss-help">{{ T.intro || "Files and folders in Transmission's download folders that no torrent uses any more. Deleted files go to the shared folder's Recycle Bin when it has one." }}</p>
      <p v-if="busy" class="small ion-padding-horizontal rss-help">{{ T.scanning || 'Looking…' }}</p>
      <p v-else-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-else-if="files && !files.length" class="small ion-padding-horizontal rss-help">{{ T.none || 'Nothing left over.' }}</p>
      <template v-if="files && files.length">
        <ion-list>
          <ion-item v-for="f in files" :key="f.path" lines="full">
            <ion-checkbox slot="start" :checked="!!picked[f.path]" @ionChange="picked = { ...picked, [f.path]: $event.detail.checked }" :aria-label="f.path"></ion-checkbox>
            <ion-label class="th-label">
              <div class="th-host ion-text-wrap">{{ base(f.path) }}</div>
              <div class="th-meta ion-text-wrap">{{ size(f.size) }} · {{ dir(f.path) }}</div>
            </ion-label>
          </ion-item>
        </ion-list>
        <div class="ion-padding-horizontal rss-actions">
          <span class="small auto-test">{{ Locale.formatString(T.selected || '{0} selected · {1}', String(count), size(total)) }}</span>
          <ion-button fill="clear" size="small" @click="all()">{{ T.all || 'Select all' }}</ion-button>
          <ion-button color="danger" size="small" @click="remove()" :disabled="!count || busy">{{ T.delete || 'Delete' }}</ion-button>
        </div>
      </template>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController, alertController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonItem, IonLabel, IonCheckbox,
} from '@ionic/vue';
import { refreshOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { vpnRequest } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList, IonItem, IonLabel, IonCheckbox },
  data() { return { files: null as any[] | null, picked: {} as Record<string, boolean>, busy: false, error: '' } },
  setup() { return { Locale, refreshOutline } },
  computed: {
    T(): Record<string, string> { return (Locale as any).leftovers || {}; },
    count(): number { return Object.values(this.picked).filter(Boolean).length; },
    total(): number { return (this.files || []).filter((f) => this.picked[f.path]).reduce((n, f) => n + f.size, 0); },
  },
  mounted() { Utils.customScrollbar(this.$refs.content); this.scan(); },
  methods: {
    close() { modalController.dismiss(); },
    size(b: number) { return Utils.formatBytes(b) || '0 B'; },
    base(p: string) { return p.split('/').pop(); },
    dir(p: string) { return p.split('/').slice(0, -1).join('/'); },
    all() { const p: Record<string, boolean> = {}; (this.files || []).forEach((f) => { p[f.path] = true; }); this.picked = p; },
    async scan() {
      this.busy = true; this.error = ''; this.picked = {};
      try { this.files = (await vpnRequest('/vpn/orphans', {}, 120000)).files || []; }
      catch (e: any) { this.error = e?.message || String(e); this.files = null; }
      finally { this.busy = false; }
    },
    async remove() {
      const paths = Object.keys(this.picked).filter((k) => this.picked[k]);
      const a = await alertController.create({
        header: this.T.confirmTitle || 'Delete these files?',
        message: Locale.formatString(this.T.confirm || '{0} item(s), {1}. They go to the Recycle Bin if the shared folder has one; otherwise they are deleted for good.', String(paths.length), this.size(this.total)) as string,
        buttons: [Locale.actions.cancel, { text: this.T.delete || 'Delete', role: 'destructive', handler: () => { this.doRemove(paths); } }],
      });
      a.present();
    },
    async doRemove(paths: string[]) {
      this.busy = true;
      try {
        const r = await vpnRequest('/vpn/orphans/delete', { paths }, 120000);
        Utils.responseToast(Locale.formatString(this.T.deleted || '{0} deleted ({1} to the Recycle Bin)', String(r.deleted), String(r.recycled)) as string);
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      this.busy = false;
      this.scan();
    },
  },
});
</script>
