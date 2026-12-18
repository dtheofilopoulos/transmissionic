<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="modalClose()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ Locale.about.about }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content :fullscreen="true" class="ion-padding about" ref="content">
      <div class="app-details">
        <img :src="iconSrc" alt="Logo">
        <h4>Transmissionic {{appVersion}}</h4>
      </div>
      <p>
        {{Locale.about.description}}
      </p>
      <p>
        {{formatText(Locale.about.github).before}}
        <a :href="repoUrl" target="_blank" rel="noopener">{{repoUrl}}</a>
        {{formatText(Locale.about.github).after}}
      </p>
      <p class="small">
        {{ Locale.basedOn }}
        <a href="https://github.com/6c65726f79/Transmissionic" target="_blank" rel="noopener">Transmissionic</a>
        (6c65726f79, MIT)
      </p>
      <div class="donate">
        <p class="small">{{ Locale.about.donate || 'Like it? Donations in Bitcoin are welcome:' }}</p>
        <div class="btc">
          <code ref="btc">{{ btcAddress }}</code>
          <ion-button fill="clear" size="small" @click="copyBtc()">{{ Locale.about.copy || 'Copy' }}</ion-button>
        </div>
      </div>

      <div v-if="isWebUI" class="updates">
        <ion-button size="default" @click="checkForUpdates()" :disabled="updates.checking">{{ Locale.checkUpdates }}</ion-button>

        <p v-if="updates.error">{{ updates.error }}</p>
        <template v-else-if="updates.available">
          <p>
            <strong>{{formatText(Locale.updateAvailable).before}}</strong>
            <a :href="updates.url" target="_blank" rel="noopener">{{updates.latest}}</a>
            <strong>{{formatText(Locale.updateAvailable).after}}</strong>
          </p>
          <template v-if="canInstall">
            <ion-button size="default" color="success" @click="install()" :disabled="updates.installing">
              <ion-spinner v-if="updates.installing" name="crescent" slot="start"></ion-spinner>
              {{ updates.installing ? installLabel : Locale.updateNow }}
            </ion-button>
            <p v-if="updates.installError" class="install-error">{{ updates.installError }}</p>
          </template>
        </template>
        <p v-else-if="updates.checked">{{ Locale.upToDate }}</p>

        <p v-if="updates.autoUpdate" class="small">
          {{ Locale.formatString(Locale.autoUpdateOn, updates.autoUpdate.installed || appVersion, lastRun) }}
        </p>
        <p v-else-if="!canInstall" class="small">
          {{ Locale.autoUpdateOff }}
          <a :href="setupUrl" target="_blank" rel="noopener">{{ Locale.howToSetUp }}</a>
        </p>
        <p v-if="logs" class="small">
          <a href="#" @click.prevent="openLogs()">{{ (Locale as any).logs?.open || 'Logs of the NAS helper and Transmission' }}</a>
        </p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { 
  isPlatform,
  modalController,
  IonContent, 
  IonHeader, 
  IonTitle, 
  IonToolbar,
  IonButton,
  IonButtons,
  IonPage,
  IonBackButton,
  IonSpinner
} from '@ionic/vue';
import { defineComponent } from 'vue';
import { Locale } from "../services/Locale";
import { Utils, themeState, logoFor } from "../services/Utils";
import { Updates, currentVersion, GITHUB_REPO } from "../services/Updates";
import { Emitter } from "../services/Emitter";
import { vpnHas } from "../services/Vpn";

declare global {
  interface Window {
      updates: any;
  }
}

export default defineComponent({
  name: 'About',
  components: { 
    IonContent, 
    IonHeader, 
    IonTitle, 
    IonToolbar,
    IonButton,
    IonButtons,
    IonPage,
    IonBackButton,
    IonSpinner
  },
  setup() {
    Utils.pushState();

    return { 
      Locale,
      updates: Updates.state,
      btcAddress: "bc1qykrusqhkp6dhryfcvj2xvygavrala2yufl9a2n",
    }
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    Updates.loadUpdaterInfo();
  },
  computed: {
    // The logo for the app's theme (its own setting, not only the system's).
    iconSrc(): string { return logoFor(themeState.dark); },
    logs(): boolean { return vpnHas('logs'); },
    appVersion: function(): string {
      return currentVersion();
    },
    repoUrl: function(): string {
      return `https://github.com/${GITHUB_REPO}`;
    },
    setupUrl: function(): string {
      return `https://github.com/${GITHUB_REPO}#install-on-synology`;
    },
    lastRun: function(): string {
      const t = this.updates.autoUpdate && this.updates.autoUpdate.lastRun;
      return t ? Utils.secondsToDate(t) : "";
    },
    canInstall: function(): boolean {
      return Updates.canInstall();
    },
    installLabel: function(): string {
      const steps: Record<string, string> = (Locale as any).updateSteps || {};
      return steps[this.updates.installStep] || steps.checking || "Updating…";
    },
    isWebUI: function() {
      return !isPlatform("electron") && !isPlatform("capacitor")
    }
  },
  methods: {
    async copyBtc() {
      try {
        await Utils.clipboardCopy(this.btcAddress);
        Utils.responseToast((Locale.about as any).copied || 'Address copied');
      } catch (e) {
        // No clipboard here (plain http): the address is selected instead
        const el = (this.$el as HTMLElement).querySelector('.btc code');
        const sel = window.getSelection();
        if (el && sel) { const r = document.createRange(); r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r); }
        Utils.responseToast((Locale.about as any).copyFailed || "Couldn't copy here: the address is selected, copy it yourself");
      }
    },
    openLogs() { Emitter.emit('open-tool', 'logs'); },
    modalClose () {
      modalController.dismiss();
    },
    formatText(text: string) {
      const clean = Locale.formatString(text,"","") as string;
      const linkStart = text.indexOf("{0}");
      return {
        before:clean.substring(0,linkStart),
        after:clean.substring(linkStart)
      }
    },
    async checkForUpdates() {
      await Updates.check();
    },
    install() {
      Updates.install();
    }
  },
});
</script>

<style scoped>
.donate { margin-top: var(--s4, 16px); }
.donate p { margin-bottom: var(--s1, 4px); }
.btc { display: flex; align-items: center; gap: var(--s2, 8px); flex-wrap: wrap; }
.btc code {
  font-size: 12px;
  letter-spacing: -0.02em;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--app-hairline, rgba(127,127,127,.15));
  user-select: all;
  word-break: break-all;
}
.btc ion-button { margin-inline-start: -8px; }
h4 {
  margin-top:0px;
}
.small {
  font-size: var(--t-meta);
  color: var(--ion-color-medium);
}
/* Text starts where the row labels start on the other screens. */
.about {
  --padding-start: calc(16px + var(--annotation-start, 16px));
  --padding-end: calc(16px + var(--annotation-start, 16px));
}
.updates ion-button {
  margin-inline: 0;
}
.updates ion-button + p,
.updates p + ion-button {
  margin-top: var(--s2);
}
.updates ion-spinner {
  width: 16px;
  height: 16px;
  margin-inline-end: 8px;
}
.install-error {
  color: var(--ion-color-danger);
}
.app-details {
  text-align: center;
  margin:40px 0px;
}
.app-details img {
  height:60px;
  margin-bottom:10px;
}
</style>