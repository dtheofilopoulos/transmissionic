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

    <ion-content class="ion-padding" ref="content">
      <p class="rss-intro small">{{ T.intro }}</p>
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>

      <template v-if="key">
        <ion-list>
          <ion-list-header><ion-label>{{ T.siri }}</ion-label></ion-list-header>
          <ion-item v-for="a in actions" :key="a.id" button :detail="false" @click="copy(url('sc/' + a.id))">
            <ion-label class="th-label">
              <div class="th-host">{{ a.name }}</div>
              <div class="th-meta">{{ a.say }}</div>
            </ion-label>
            <ion-icon slot="end" :icon="copied == 'sc/' + a.id ? checkmarkOutline : copyOutline" color="primary" :aria-label="T.copy"></ion-icon>
          </ion-item>
          <div class="ion-padding-horizontal sc-steps">
            <p class="small"><strong>{{ T.howTitle }}</strong></p>
            <ol class="small">
              <li>{{ T.how1 }}</li>
              <li>{{ T.how2 }}</li>
              <li>{{ T.how3 }}</li>
              <li>{{ T.how4 }}</li>
            </ol>
            <p class="small rss-help">{{ T.addHow }}</p>
          </div>
        </ion-list>

        <ion-list>
          <ion-list-header><ion-label>{{ T.widget }}</ion-label></ion-list-header>
          <ion-item button :detail="false" @click="copy(url('widget'))">
            <ion-label class="th-label"><div class="th-host">{{ T.widgetPage }}</div><div class="th-meta">{{ T.widgetHelp }}</div></ion-label>
            <ion-icon slot="end" :icon="copied == 'widget' ? checkmarkOutline : copyOutline" color="primary" :aria-label="T.copy"></ion-icon>
          </ion-item>
          <ion-item button :detail="false" :href="url('widget')" target="_blank" rel="noopener">
            <ion-label>{{ T.openWidget }}</ion-label>
          </ion-item>
        </ion-list>

        <ion-list>
          <ion-list-header><ion-label>{{ T.keyTitle }}</ion-label></ion-list-header>
          <p class="small ion-padding-horizontal rss-help">{{ T.keyHelp }}</p>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" color="danger" size="small" @click="renew()">{{ T.renew }}</ion-button>
          </div>
        </ion-list>
      </template>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { modalController, alertController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList, IonListHeader, IonItem, IonLabel } from '@ionic/vue';
import { copyOutline, checkmarkOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { vpnRequest, vpnControlBase } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList, IonListHeader, IonItem, IonLabel },
  data() { return { key: '', error: '', copied: '' } },
  setup() { return { Locale, copyOutline, checkmarkOutline } },
  computed: {
    T(): Record<string, string> { return (Locale as any).shortcuts || {}; },
    actions(): Array<{ id: string; name: string; say: string }> {
      const A = (this.T as any);
      return [
        { id: 'status', name: A.status, say: A.statusSay },
        { id: 'pause', name: A.pause, say: A.pauseSay },
        { id: 'resume', name: A.resume, say: A.resumeSay },
        { id: 'slow', name: A.slow, say: A.slowSay },
        { id: 'vpn-on', name: A.vpnOn, say: A.vpnOnSay },
        { id: 'vpn-off', name: A.vpnOff, say: A.vpnOffSay },
        { id: 'add', name: A.add, say: A.addSay },
      ];
    },
  },
  async mounted() {
    Utils.customScrollbar(this.$refs.content);
    try { this.key = (await vpnRequest('/vpn/shortcut-key')).key; }
    catch (e: any) { this.error = e?.message || String(e); }
  },
  methods: {
    close() { modalController.dismiss(); },
    url(path: string) { return vpnControlBase() + '/vpn/' + path + '?k=' + this.key; },
    async copy(text: string) {
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        // Over plain HTTP the clipboard API is off: fall back to a selection
        const t = document.createElement('textarea');
        t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); } finally { t.remove(); }
      }
      this.copied = text.includes('/sc/') ? 'sc/' + text.split('/sc/')[1].split('?')[0] : 'widget';
      Utils.responseToast(this.T.copied);
      setTimeout(() => { this.copied = ''; }, 2000);
    },
    async renew() {
      const a = await alertController.create({
        header: this.T.renew, message: this.T.renewConfirm,
        buttons: [
          { text: Locale.actions.cancel, role: 'cancel' },
          { text: this.T.renew, role: 'destructive', handler: async () => {
            try { this.key = (await vpnRequest('/vpn/shortcut-key/new', {})).key; Utils.responseToast(this.T.renewed); }
            catch (e: any) { Utils.responseToast(e?.message || String(e)); }
          } },
        ],
      });
      await a.present();
    },
  },
});
</script>

<style scoped>
.sc-steps ol { margin: 4px 0 8px; padding-inline-start: 20px; }
.sc-steps li { margin: 2px 0; }
</style>
