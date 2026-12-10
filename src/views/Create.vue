<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title || 'Create a torrent' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="start()" :disabled="job.running || !path.trim()" :aria-label="T.create || 'Create'" :title="T.create || 'Create'">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding" ref="content">
      <p class="small ion-padding-horizontal rss-help">{{ T.intro || 'Made on the NAS from a file or folder there. The .torrent is saved next to it.' }}</p>
      <ion-list>
        <ion-item>
          <ion-label position="stacked">{{ T.path || 'File or folder on the NAS' }}</ion-label>
          <ion-input v-model="path" :placeholder="T.pathHint || '/volume1/video/My film'" autocomplete="off"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="stacked">{{ T.trackers || 'Trackers, one per line' }}</ion-label>
          <ion-textarea v-model="trackers" :auto-grow="true" :rows="3" placeholder="https://tracker.example.org/announce"></ion-textarea>
        </ion-item>
        <ion-item>
          <ion-label position="stacked">{{ T.comment || 'Comment (optional)' }}</ion-label>
          <ion-input v-model="comment"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label class="ion-text-wrap">{{ T.private || 'Private' }}<p>{{ T.privateHelp || 'For private trackers: no DHT or peer exchange.' }}</p></ion-label>
          <ion-toggle slot="end" v-model="priv" :aria-label="T.private || 'Private'"></ion-toggle>
        </ion-item>
        <ion-item lines="none">
          <ion-label class="ion-text-wrap">{{ T.seed || 'Start seeding' }}<p>{{ T.seedHelp || 'Adds it to Transmission, seeding from the files where they are.' }}</p></ion-label>
          <ion-toggle slot="end" v-model="seed" :aria-label="T.seed || 'Start seeding'"></ion-toggle>
        </ion-item>
      </ion-list>
      <div v-if="job.running || job.file || job.error" class="ion-padding-horizontal">
        <p v-if="job.running" class="small rss-help">{{ Locale.formatString(T.hashing || 'Reading {0}… {1}%', job.name, Math.floor(job.done * 100)) }}</p>
        <div v-if="job.running" class="mk-bar" role="progressbar" :aria-valuenow="Math.floor(job.done * 100)" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: (job.done * 100) + '%' }"></i></div>
        <p v-if="job.error" class="small rss-err">{{ job.error }}</p>
        <p v-else-if="job.file && !job.running" class="small rss-help">{{ Locale.formatString(job.added ? (T.doneSeeding || 'Saved as {0}, and seeding.') : (T.done || 'Saved as {0}.'), job.file) }}</p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonItem, IonLabel, IonInput, IonTextarea, IonToggle,
} from '@ionic/vue';
import { checkmarkOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { vpnRequest } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList, IonItem, IonLabel, IonInput, IonTextarea, IonToggle },
  data() {
    return { path: '', trackers: '', comment: '', priv: false, seed: true, job: { running: false, done: 0, name: '', file: '', error: '', added: false } as any, timer: 0 }
  },
  setup() { return { Locale, checkmarkOutline } },
  computed: { T(): Record<string, string> { return (Locale as any).create || {}; } },
  mounted() { Utils.customScrollbar(this.$refs.content); this.poll(); },
  unmounted() { clearTimeout(this.timer); },
  methods: {
    close() { modalController.dismiss(); },
    async start() {
      try {
        await vpnRequest('/vpn/create-torrent', { path: this.path.trim(), trackers: this.trackers.split('\n').map((s) => s.trim()).filter(Boolean), private: this.priv, comment: this.comment, seed: this.seed });
        this.job = { running: true, done: 0, name: this.path.split('/').pop() };
        this.poll();
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
    },
    async poll() {
      clearTimeout(this.timer);
      try {
        this.job = await vpnRequest('/vpn/create-torrent/status');
        if (this.job.running) this.timer = window.setTimeout(() => this.poll(), 1000);
        else if (this.job.added) Emitter.emit('refresh', true);
      } catch (e) { /* the page stays as it is */ }
    },
  },
});
</script>
