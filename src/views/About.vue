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
    <ion-content :fullscreen="true" class="ion-padding" ref="content">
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
        {{ Locale.forkOf }}
        <a href="https://github.com/6c65726f79/Transmissionic" target="_blank" rel="noopener">6c65726f79/Transmissionic</a>
      </p>
      <p>
        {{formatText(Locale.about.poeditor).before}}
        <a href="https://poeditor.com/join/project?hash=sbVnI9eo3d" target="_blank" rel="noopener">https://poeditor.com/join/project?hash=sbVnI9eo3d</a>
        {{formatText(Locale.about.poeditor).after}}
      </p>

      <div v-if="isWebUI" class="updates">
        <ion-button size="default" @click="checkForUpdates()" :disabled="updates.checking">{{ Locale.checkUpdates }}</ion-button>

        <p v-if="updates.error">{{ updates.error }}</p>
        <p v-else-if="updates.available">
          <strong>{{formatText(Locale.updateAvailable).before}}</strong>
          <a :href="updates.url" target="_blank" rel="noopener">{{updates.latest}}</a>
          <strong>{{formatText(Locale.updateAvailable).after}}</strong>
        </p>
        <p v-else-if="updates.checked">{{ Locale.upToDate }}</p>

        <p v-if="updates.autoUpdate" class="small">
          {{ Locale.formatString(Locale.autoUpdateOn, updates.autoUpdate.installed || appVersion, lastRun) }}
        </p>
        <p v-else class="small">
          {{ Locale.autoUpdateOff }}
          <a :href="setupUrl" target="_blank" rel="noopener">{{ Locale.howToSetUp }}</a>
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
  IonBackButton
} from '@ionic/vue';
import { defineComponent } from 'vue';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { Updates, currentVersion, GITHUB_REPO } from "../services/Updates";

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
    IonBackButton
  },
  setup() {
    Utils.pushState();

    return { 
      Locale,
      updates: Updates.state,
      iconSrc:"./assets/icon/favicon.svg" // Force Vue.js to load relative path without transformAssetUrls
    }
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    Updates.loadUpdaterInfo();
  },
  computed: {
    appVersion: function(): string {
      return currentVersion();
    },
    repoUrl: function(): string {
      return `https://github.com/${GITHUB_REPO}`;
    },
    setupUrl: function(): string {
      return `https://github.com/${GITHUB_REPO}#automatic-updates`;
    },
    lastRun: function(): string {
      const t = this.updates.autoUpdate && this.updates.autoUpdate.lastRun;
      return t ? Utils.secondsToDate(t) : "";
    },
    isWebUI: function() {
      return !isPlatform("electron") && !isPlatform("capacitor")
    }
  },
  methods: {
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
    }
  },
});
</script>

<style scoped>
h4 {
  margin-top:0px;
}
.small {
  font-size: 0.85em;
  opacity: 0.8;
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