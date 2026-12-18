<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="modalClose()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ Locale.settings }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="saveSettings()" fill="clear" :aria-label="Locale.save" :title="Locale.save">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content :fullscreen="true" class="ion-padding" ref="content">
      <ion-list>
        <ion-list-header>
          <ion-label>
              {{ Locale.interface }}
          </ion-label>
        </ion-list-header>

        <ion-item>
          <ion-label>{{ Locale.language }}</ion-label>
          <ion-select v-model="sharedState.language" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
            <ion-select-option value="default">{{ Locale.default }}</ion-select-option>
            <ion-select-option value="cs">Čeština</ion-select-option>
            <ion-select-option value="de">Deutsch</ion-select-option>
            <ion-select-option value="de-at">Österreichisches Deutsch</ion-select-option>
            <ion-select-option value="el">ελληνικά</ion-select-option>
            <ion-select-option value="en">English</ion-select-option>
            <ion-select-option value="es-CL">Español chileno</ion-select-option>
            <ion-select-option value="es-CR">Español costarricense</ion-select-option>
            <ion-select-option value="fr">Français</ion-select-option>
            <ion-select-option value="fr-ch">Français de Suisse</ion-select-option>
            <ion-select-option value="hu">Magyar</ion-select-option>
            <ion-select-option value="it">Italiano</ion-select-option>
            <ion-select-option value="ko">한국어</ion-select-option>
            <ion-select-option value="nl">Nederlands</ion-select-option>
            <ion-select-option value="pl">Polskie</ion-select-option>
            <ion-select-option value="pt">Português</ion-select-option>
            <ion-select-option value="pt-br">Português Brasileiro</ion-select-option>
            <ion-select-option value="ru">Pусский</ion-select-option>
            <ion-select-option value="sk">Slovenčina</ion-select-option>
            <ion-select-option value="uk">Українська</ion-select-option>
            <ion-select-option value="zh-cn">简体中文</ion-select-option>
            <ion-select-option value="zh-tw">繁體中文</ion-select-option>
          </ion-select>
        </ion-item>
          
        <ion-item>
          <ion-label>{{ Locale.theme }}</ion-label>
          <ion-select v-model="sharedState.colorScheme" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
            <ion-select-option value="default">{{ Locale.default }}</ion-select-option>
            <ion-select-option value="light">{{ Locale.light }}</ion-select-option>
            <ion-select-option value="dark">{{ Locale.dark }}</ion-select-option>
          </ion-select>
        </ion-item>

        <ion-item>
          <ion-label>{{ Locale.speedUnit }}</ion-label>
          <ion-toggle v-model="sharedState.useBits"></ion-toggle>
        </ion-item>
        
        <ion-item>
          <ion-label>{{ Locale.compactMode }}</ion-label>
          <ion-toggle v-model="sharedState.compactMode"></ion-toggle>
        </ion-item>

        <ion-item v-if="mediaKnown">
          <ion-label class="ion-text-wrap">{{ (Locale as any).mediaInfo || 'Posters and titles' }}<p>{{ (Locale as any).mediaInfoHelp || 'From Radarr and Sonarr, through Transmissionist: the movie or episode instead of the file name.' }}</p></ion-label>
          <ion-toggle v-model="sharedState.mediaInfo"></ion-toggle>
        </ion-item>

        <ion-item>
          <ion-label>{{ Locale.expandSideMenu }}</ion-label>
          <ion-toggle v-model="sharedState.expandMenu"></ion-toggle>
        </ion-item>

        <ion-item>
          <ion-label>{{ Locale.showTrackerList }}</ion-label>
          <ion-toggle v-model="sharedState.showTrackerList"></ion-toggle>
        </ion-item>
        
        <ion-item>
          <ion-label>{{ Locale.displayFlag }}*</ion-label>
          <ion-toggle v-model="sharedState.ipFlags"></ion-toggle>
        </ion-item>
        <div class="annotation">
          * {{ Locale.formatString(Locale.useIpApi,'country.is') }} <a href="http://country.is/" target="_blank" rel="noopener" aria-label="country.is" title="country.is"><ion-icon slot="icon-only" :icon="informationCircleOutline"></ion-icon></a>
        </div>
      </ion-list>

      <!-- Home and away: the NAS's own address at home, QuickConnect away -->
      <ion-list v-if="whereKnown">
        <ion-item>
          <ion-label class="ion-text-wrap">{{ L.where?.title || 'Switch between home and away' }}<p>{{ L.where?.help || 'When the address the app was opened on doesn\u2019t answer, it moves to the other one: the NAS\u2019s own address at home, your public address away. Each keeps its own settings and notifications.' }}</p></ion-label>
          <ion-toggle slot="end" v-model="whereOn" :aria-label="L.where?.title || 'Switch between home and away'"></ion-toggle>
        </ion-item>
      </ion-list>

      <!-- This device: notifications from the NAS and the app icon's badge -->
      <ion-list v-if="pushOffered">
        <ion-list-header>
          <ion-label>{{ P.title }}</ion-label>
        </ion-list-header>
        <ion-item>
          <ion-label class="ion-text-wrap">{{ P.notifications }}<p>{{ pushHint }}</p></ion-label>
          <ion-toggle slot="end" :checked="push.state == 'on'" :disabled="push.busy || !['on','off'].includes(push.state)"
            @ionChange="togglePush($event.detail.checked, $event.target)" :aria-label="P.notifications"></ion-toggle>
        </ion-item>
        <ion-item v-if="push.state == 'on'" button :detail="false" @click="sendTest()">
          <ion-label>{{ P.test }}</ion-label>
        </ion-item>
        <ion-item v-if="badgeSupported">
          <ion-label class="ion-text-wrap">{{ P.badge }}<p>{{ P.badgeHelp }}</p></ion-label>
          <ion-toggle slot="end" v-model="sharedState.iconBadge" :aria-label="P.badge"></ion-toggle>
        </ion-item>
        <ion-item v-if="has('shortcuts')" button detail @click="tool('shortcuts')">
          <ion-label class="ion-text-wrap">{{ L.shortcuts?.menu || 'Shortcuts & widget' }}<p>{{ L.shortcuts?.short || 'Siri, the Shortcuts app and a widget page' }}</p></ion-label>
        </ion-item>
        <p v-if="push.error" class="small ion-padding-horizontal rss-err">{{ push.error }}</p>
      </ion-list>

      <!-- On the NAS: what the NordVPN Transmission helper does there -->
      <ion-list v-if="has('rss') || has('automation') || has('backup')">
        <ion-list-header><ion-label>{{ L.onNas?.title || 'On the NAS' }}</ion-label></ion-list-header>
        <ion-item v-if="has('rss')" button detail @click="tool('rss')">
          <ion-label class="ion-text-wrap">{{ L.rss?.menu || 'RSS feeds' }}<p>{{ L.onNas?.rss || 'Feeds checked on the NAS, with this page closed' }}</p></ion-label>
        </ion-item>
        <ion-item v-if="has('automation')" button detail @click="tool('auto')">
          <ion-label class="ion-text-wrap">{{ L.auto?.menu || 'Sorting & cleanup' }}<p>{{ L.onNas?.auto || 'Sorting, cleanup, search and connected services' }}</p></ion-label>
        </ion-item>
        <ion-item v-if="has('backup')" button detail @click="tool('backups')">
          <ion-label class="ion-text-wrap">{{ L.backups?.menu || 'Backups' }}<p>{{ L.onNas?.backups || 'These settings, saved to a NAS folder' }}</p></ion-label>
        </ion-item>
      </ion-list>

      <ion-list>
        <ion-list-header>{{ R.title || 'Torrent rows' }}</ion-list-header>
        <ion-item>
          <ion-label>{{ R.active || 'While downloading' }}</ion-label>
          <ion-select slot="end" multiple interface="alert" :value="rowList('rowActive')" @ionChange="setRows('rowActive', $event.detail.value)" :aria-label="R.active || 'While downloading'" :cancel-text="Locale.actions.cancel" :ok-text="Locale.ok">
            <ion-select-option v-for="f in rowFields" :key="f.id" :value="f.id">{{ f.label }}</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item>
          <ion-label>{{ R.done || 'Finished' }}</ion-label>
          <ion-select slot="end" multiple interface="alert" :value="rowList('rowDone')" @ionChange="setRows('rowDone', $event.detail.value)" :aria-label="R.done || 'Finished'" :cancel-text="Locale.actions.cancel" :ok-text="Locale.ok">
            <ion-select-option v-for="f in rowFields" :key="f.id" :value="f.id">{{ f.label }}</ion-select-option>
          </ion-select>
        </ion-item>
      </ion-list>

      <ion-list>
        <ion-list-header>
          <ion-label>
              {{ Locale.connection }}
          </ion-label>
        </ion-list-header>

        <ion-item>
          <ion-label position="floating">{{ Locale.refreshInterval }}</ion-label>
          <ion-input type="number" v-model.number="sharedState.refreshInterval" ></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="floating">{{ Locale.connectionTimeout }}</ion-label>
          <ion-input type="number" v-model.number="sharedState.timeout" ></ion-input>
        </ion-item>
      </ion-list>

      <ion-list>
        <ion-list-header>
          <ion-label>
              {{ Locale.searchBy }}
          </ion-label>
        </ion-list-header>
        
        <ion-item>
          <ion-label>{{ Locale.name }}</ion-label>
          <ion-checkbox slot="start" v-model.boolean="sharedState.searchByName"></ion-checkbox>
        </ion-item>

        <ion-item>
          <ion-label>{{ Locale.downloadDir }}</ion-label>
          <ion-checkbox slot="start" v-model.boolean="sharedState.searchByDirectory"></ion-checkbox>
        </ion-item>
      </ion-list>

      <ion-list>
        <ion-list-header>
          <ion-label>
              {{ Locale.preset }}
          </ion-label>
        </ion-list-header>
        
        <ion-item>
          <ion-label>{{ Locale.rememberSelectedPreset }}</ion-label>
          <ion-toggle v-model="sharedState.rememberSelectedPreset"></ion-toggle>
        </ion-item>

        <ion-item>
          <ion-label class="ion-text-wrap">{{ Locale.rememberDownloadDir }}</ion-label>
          <ion-toggle v-model="sharedState.rememberDownloadDir"></ion-toggle>
        </ion-item>

        <ion-item>
          <ion-label class="ion-text-wrap">{{ (Locale as any).quickAdd || 'Add without asking' }}<p>{{ (Locale as any).quickAddHelp || 'Magnet links and .torrent files go straight in, with your usual folder and preset. The add screen shows only if something needs fixing.' }}</p></ion-label>
          <ion-toggle v-model="sharedState.quickAdd"></ion-toggle>
        </ion-item>

        <ion-item v-if="bookmarkletEnabled">
          <ion-label class="ion-text-wrap">{{ Locale.checkForUpdatesAuto }}</ion-label>
          <ion-toggle v-model="sharedState.checkForUpdates"></ion-toggle>
        </ion-item>
        
        <div class="ion-padding small">
          <ion-button size="default" @click="exportPreset">{{ Locale.export }}</ion-button>
          <ion-button size="default" @click="inputPreset">{{ Locale.import }}</ion-button>
          <input type="file" id="importPreset" accept=".json" @change="importPreset"/>
        </div>
      </ion-list>

      <ion-list v-if="protocolHandlerAvailable">
        <ion-list-header>
          <ion-label>
              {{ Locale.protocols }}
          </ion-label>
        </ion-list-header>
        
        <ion-item>
          <ion-label>{{ Locale.openMagnetLinks }}</ion-label>
          <ion-toggle v-model="sharedState.openMagnetLinks"></ion-toggle>
        </ion-item>
      </ion-list>

      <ion-list v-if="bookmarkletEnabled">
        <ion-list-header>
          <ion-label>
            {{ Locale.bookmarklet }}
          </ion-label>
        </ion-list-header>

        <ion-item>
          {{ Locale.bookmarkletDetail }}
        </ion-item>

        <div class="ion-padding small">
          <a :href="bookmarkletScript"><ion-button size="default">Download with Transmissionic</ion-button></a>
        </div>
      </ion-list>

      <ion-list>
        <ion-list-header>
          <ion-label>
            {{ Locale.reset }}
          </ion-label>
        </ion-list-header>

        <div class="ion-padding small">
          <ion-button size="default" @click="resetSettings()">{{ Locale.resetSettings }}</ion-button>
        </div>
      </ion-list>
    </ion-content>
    
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { 
  modalController,
  alertController,
  IonContent, 
  IonHeader, 
  IonTitle, 
  IonToolbar,
  IonList,
  IonItem, 
  IonLabel,
  IonListHeader,
  IonSelect,
  IonSelectOption,
  IonIcon,
  IonButtons,
  IonButton,
  IonPage,
  IonInput,
  IonBackButton,
  IonToggle,
  isPlatform,
  IonCheckbox
} from '@ionic/vue';
import {
  saveOutline,
  saveSharp,
  informationCircleOutline,
  informationCircleSharp,
  checkmarkOutline,
} from 'ionicons/icons';
import { Utils } from "../services/Utils";
import { Locale } from "../services/Locale";
import { UserSettings } from "../services/UserSettings";
import { FileHandler } from '../services/FileHandler';
import { Push, refreshPush, enablePush, disablePush, testPush, setBadge } from '../services/Push';
import { vpnHas } from '../services/Vpn';
import { Emitter } from '../services/Emitter';
import { Where } from '../services/Where';
import { Media } from '../services/Media';

declare global {
  interface Window {
    magnetProtocol: any;
  }
}

const bookmarkletFunction = (href: string) => {
  let found=0;
  let selection=(getSelection()||"").toString();
  const hashRegex = /^[0-9a-fA-F]{40}$/;
  const magnetRegex = /^magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,}(&.+)?$/;
  if(selection.match(hashRegex)||selection.match(magnetRegex)){
    found=4;
  }
  else {
    document.querySelectorAll('a').forEach((link)=> {
      if(found<1 && link.href.match(/\/(torrent|download|get|dl)\W/)){
        selection="url:"+link.href;
        found=1;
      }
      else if(found<2 && link.href.match(/\.torrent$/)){
        selection="url:"+link.href;
        found=2;
      }
      else if(found<3 && link.href.match(magnetRegex)){
        selection=link.href;
        found=3;
      }
    });
  }
  found ? window.open(href+"#"+encodeURIComponent(selection)) : alert("No torrent or magnet link found.");
}

export default defineComponent({
  name: 'Settings',
  data() {
    return {
      sharedState: UserSettings.state,
      privateState: {},
      push: Push,
      whereKnown: Where.known(),
      mediaKnown: Object.keys(Media.state.items).length > 0 && !Media.state.off,
      whereOn: Where.enabled()
    }
  },
  components: { 
    IonContent, 
    IonHeader, 
    IonTitle, 
    IonToolbar,
    IonList,
    IonItem, 
    IonLabel,
    IonListHeader,
    IonSelect,
    IonSelectOption,
    IonIcon,
    IonButtons,
    IonButton,
    IonPage,
    IonInput,
    IonBackButton,
    IonToggle,
    IonCheckbox
  },
  computed: {
    R(): Record<string, string> { return (Locale as any).rows || {}; },
    rowFields(): Array<{ id: string; label: string }> {
      const R: any = (Locale as any).rows || {};
      return [
        { id: 'down', label: R.down || 'Downloaded' }, { id: 'up', label: R.up || 'Uploaded' },
        { id: 'ratio', label: R.ratio || 'Ratio' }, { id: 'eta', label: R.eta || 'Time left' },
        { id: 'size', label: R.size || 'Size and progress' }, { id: 'labels', label: R.labels || 'Labels' },
        { id: 'added', label: R.added || 'Date added' }, { id: 'dir', label: R.dir || 'Folder' },
        { id: 'seeding', label: R.seeding || 'Seeding time' },
      ];
    },
    P(): Record<string, string> { return (Locale as any).push || {}; },
    pushOffered(): boolean { return (this.push.from !== '' || vpnHas('push')) && this.bookmarkletEnabled; },
    L(): any { return Locale as any; },
    badgeSupported(): boolean { return 'setAppBadge' in navigator && window.isSecureContext; },
    pushHint(): string {
      const P: any = (Locale as any).push || {};
      const help = this.push.from === 'transmissionist' ? (P.helpTm || P.help) : P.help;
      return ({ 'needs-https': P.needsHttps, 'needs-home-screen': P.needsHomeScreen, denied: P.denied, unsupported: P.unsupported, on: P.on, off: help } as any)[this.push.state] || '';
    },
    bookmarkletEnabled(): boolean {
      return !isPlatform("electron") && !isPlatform("capacitor")
    },
    protocolHandlerAvailable(): boolean {
      return !isPlatform("electron") && !isPlatform("capacitor") && navigator.registerProtocolHandler!==undefined
    }
  },
  setup() {
    Utils.pushState();
    const href = window.location.href.replace(window.location.hash,"");
    const bookmarkletScript = `javascript:(${bookmarkletFunction})("${href}");`;

    return { 
      Locale,
      bookmarkletScript,
      saveOutline,
      checkmarkOutline,
      saveSharp,
      informationCircleOutline,
      informationCircleSharp
    }
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    refreshPush().catch(() => undefined);
  },
  watch: {
    whereOn(on: boolean) { Where.setEnabled(on); },
    'sharedState.iconBadge'(on: boolean) { if (!on) setBadge(0); },
  },
  methods: {
    has(f: string): boolean { return vpnHas(f); },
    tool(id: string) { Emitter.emit(id == 'rss' ? 'rss-feeds' : 'open-tool', id == 'rss' ? undefined : id); },
    rowList(key: string): string[] { return String(this.sharedState[key] || '').split(',').filter(Boolean); },
    setRows(key: string, v: any) { this.sharedState[key] = (Array.isArray(v) ? v : []).join(','); },
    async togglePush(on: boolean, el?: any) {
      try {
        if (on && this.push.state !== 'on') await enablePush();
        else if (!on && this.push.state === 'on') await disablePush();
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      // Whatever happened, the switch shows what is really set.
      if (el) el.checked = this.push.state === 'on';
    },
    async sendTest() {
      try { await testPush(); Utils.responseToast((Locale as any).push?.testSent || 'Sent'); }
      catch (e: any) { Utils.responseToast(e?.message || String(e)); }
    },
    saveSettings () {
      UserSettings.saveSettings();
      Utils.responseToast("success");
      Utils.registerMagnetLinkProtocol();
      this.modalClose(); // the tick saves and closes
    },
    modalClose () {
      modalController.dismiss();
    },
    async resetSettings(){
      const alert = await alertController
        .create({
          header: Locale.prompt.confirmation,
          message: Locale.prompt.reset,
          buttons: [
            {
              text: Locale.actions.cancel,
              role: 'cancel'
            },
            {
              text: Locale.prompt.confirm,
              handler: () => {
                UserSettings.resetSettings();
              },
            },
          ],
        });
      return alert.present();
    },
    exportPreset() {
      UserSettings.loadPresets()
        .then(presets => {
          Utils.downloadFile(JSON.stringify(presets), 'preset.json', 'application/json');
        });
    },
    inputPreset() {
      document.getElementById('importPreset')?.click();
    },
    async importPreset(e: Event) {
      const files = (e.target as HTMLInputElement).files;
      if(files){
        let json: Record<string,any> = {};
        const content = Buffer.from(await FileHandler.readFile(files[0])).toString();
        try {
          json = JSON.parse(content);
        } catch (e) {json={}}

        if(this.validatePreset(json)){
          UserSettings.savePresets(json);
          Utils.responseToast("success");
        }
        else {
          Utils.responseToast("Invalid preset file");
        }
      }
    },
    validatePreset(preset: Record<string,any>) {
      let valid=false;
      const keys = Object.keys(preset)
      if(keys.length>0){
        const properties = Object.keys(preset[keys[0]]);
        if(properties.includes('start') && properties.includes('downloadDir') && properties.includes('bandwidthPriority') && properties.includes('other')){
          valid=true;
        }
      }
      return valid;
    }
  },
});
</script>

<style scoped>
.content {
  padding-top:var(--offset-top);
}

.annotation {
  /* Starts where the row labels start (16px, 20px on iPhone and iPad). */
  padding: 10px 16px 0 var(--annotation-start, 16px);
  color:var(--ion-color-medium);
}
.annotation a {
  color:inherit;
}
.annotation ion-icon {
  vertical-align: middle;
}

#importPreset {
  display:none;
}
</style>
