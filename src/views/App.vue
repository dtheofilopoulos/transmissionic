<template>
  <ion-app>
    <ion-split-pane contentId="main-content" :disabled="!sharedState.expandMenu">
      <ion-menu contentId="main-content" type="overlay" menu-id="left" :swipeGesture="privateState.swipeEnabled" v-on:ionDidClose="closeTrackerList()" v-on:ionDidOpen="Utils.pushState()">

        <!-- Main menu -->
        <div class="brand">
          <img :src="logoSrc" alt="" width="24" height="24">
          <span>Transmiss<span class="accent">ionic</span></span>
        </div>

        <ion-content v-show="!privateState.trackerListOpened || sharedState.showTrackerList" id="navigation" ref="navigation" scrollbar :class="{separator: sharedState.showTrackerList}">
          <ion-list id="servers-list">
            <ion-list-header>{{ Locale.servers }}</ion-list-header>
  
            <ion-menu-toggle class="ion-activatable" :auto-hide="false" v-for="(s, i) in privateState.serverList" :key="i">
              <ion-item @click="selectServer(i)" class="hydrated" lines="none" :detail="false" :class="{ selected: privateState.selectedServer === i }" button>
                <span slot="start" class="server-status" :class="serverStatus(i)" :title="serverStatusLabel(i)"></span>
                <ion-label>{{ s.name }}</ion-label>
                <ion-icon slot="end" class="edit" :ios="pencilOutline" :md="pencilSharp" @click="openServerDetailsModal(i,$event)" tabindex="0" :aria-label="Locale.serverDetails" :title="Locale.serverDetails"></ion-icon>
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle :auto-hide="false">
              <ion-item @click="addServer($event)" class="hydrated" lines="none" :detail="false" button>
                <ion-icon slot="start" :ios="addOutline" :md="addSharp"></ion-icon>
                <ion-label>{{ Locale.add }}</ion-label>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>

          <ion-list id="trackers-list" v-show="!sharedState.showTrackerList">
            <ion-list-header>{{ LocaleController.getForm("tracker","other") }}</ion-list-header>

            <ion-menu-toggle :auto-hide="false">
              <ion-item @click="openTrackerList($event)" id="tracker-dropdown" lines="none" :detail="false" button>
                <ion-label>{{ privateState.selectedTracker ? Utils.trackerDomain(privateState.selectedTracker).protocol+"://"+Utils.trackerDomain(privateState.selectedTracker).domain : Locale.filters.all }}</ion-label>
                <div slot="end">
                  <ion-icon :ios="caretDownOutline" :md="caretDownSharp"></ion-icon>
                </div>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>
  
          <ion-list id="filters-list">
            <ion-list-header>{{ Locale.filters.filters }}</ion-list-header>

            <!-- 5S: situational filters (error, queued, verifying, selected) only show when they hold torrents -->
            <ion-menu-toggle :auto-hide="false" v-for="(f, index) in privateState.filters" :key="index"
              v-show="f.id <= 5 || privateState.torrentFilters[f.id] > 0 || privateState.selectedFilter === index">
              <ion-item @click="privateState.selectedFilter = index" lines="none" :class="{ selected: privateState.selectedFilter === index, alert: f.id === 6 && privateState.torrentFilters[f.id] > 0 }" button>
                <ion-icon slot="start" :ios="f.iosIcon" :md="f.mdIcon"></ion-icon>
                <ion-label class="text-transform">{{ f.label() }}</ion-label>
                <span slot="end" class="count">{{ privateState.torrentFilters[f.id] || "" }}</span>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>

          <!-- Labels: only shown when torrents have labels -->
          <ion-list id="labels-list" v-if="labelList.length>0">
            <ion-list-header>{{ Locale.labels }}</ion-list-header>
            <ion-menu-toggle :auto-hide="false" v-for="l in labelList" :key="l.name">
              <ion-item @click="selectLabel(l.name)" lines="none" :class="{ selected: privateState.selectedLabel===l.name }" button>
                <ion-icon slot="start" :ios="pricetagOutline" :md="pricetagSharp"></ion-icon>
                <ion-label>{{ l.name }}</ion-label>
                <span slot="end" class="count">{{ l.count }}</span>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>

          <!-- Automation: offered by the NordVPN Transmission package's helper -->
          <ion-list id="automation-list" v-if="vpnHas('rss')">
            <ion-list-header>{{ (Locale as any).rss?.section || 'Automation' }}</ion-list-header>
            <ion-menu-toggle :auto-hide="false" v-for="m in automationMenu" :key="m.id">
              <ion-item @click="openTool(m.id)" lines="none" :detail="false" button>
                <ion-icon slot="start" :icon="m.icon"></ion-icon>
                <ion-label>{{ m.label }}</ion-label>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>
        </ion-content>

        <!-- Tracker list -->
        <ion-content v-show="privateState.trackerListOpened || sharedState.showTrackerList" id="trackers" ref="trackers">
          <ion-list>
            <ion-list-header>{{ LocaleController.getForm("tracker","other") }}</ion-list-header>
            <ion-menu-toggle :auto-hide="false">
              <ion-item @click="openTrackerHealth()" lines="none" :detail="false" button>
                <ion-icon slot="start" :ios="pulseOutline" :md="pulseSharp"></ion-icon>
                <ion-label>{{ Locale.trackerHealth }}</ion-label>
              </ion-item>
            </ion-menu-toggle>
            <ion-menu-toggle :auto-hide="false">
              <ion-item @click="selectTracker()" lines="none" :class="{selected:privateState.selectedTracker==''}" button>
                <ion-label>{{ Locale.filters.all }}</ion-label>
              </ion-item>
            </ion-menu-toggle>
            <ion-menu-toggle :auto-hide="false" v-for="tracker in trackerList" :key="tracker.id">
              <ion-item @click="selectTracker(tracker)" lines="none" :class="{selected:privateState.selectedTracker==tracker.announce}" button>
                <ion-label :title="tracker.announce">{{tracker.announce}}</ion-label>
                <span slot="end" class="count">{{ tracker.ids.length }}</span>
              </ion-item>
            </ion-menu-toggle>
            <ion-infinite-scroll
              @ionInfinite="displayTrackers($event)" 
              threshold="100px" 
              v-if="!sharedState.showTrackerList"
            >
              <ion-infinite-scroll-content
                loading-spinner="circular">
              </ion-infinite-scroll-content>
            </ion-infinite-scroll>
          </ion-list>
        </ion-content>

      </ion-menu>
      
      <!-- Torrent list -->
      <List id="main-content"></List>
    </ion-split-pane>
  </ion-app>
</template>

<script lang="ts">
import { defineComponent,computed } from 'vue';
import { 
  modalController,
  toastController,
  menuController,
  IonApp, 
  IonContent, 
  IonIcon, 
  IonItem, 
  IonLabel, 
  IonList, 
  IonListHeader, 
  IonMenu, 
  IonMenuToggle, 
  IonSplitPane,
  IonInfiniteScroll, 
  IonInfiniteScrollContent
} from '@ionic/vue';
import {
  serverOutline,
  serverSharp,
  pencilOutline,
  pencilSharp,
  addOutline,
  addSharp,
  caretDownOutline,
  caretDownSharp,
  pricetagOutline,
  pricetagSharp,
  pulseOutline,
  pulseSharp,
  settingsOutline,
  settingsSharp,
  layersOutline,
  layersSharp,
  flashOutline,
  flashSharp,
  cloudDownloadOutline,
  cloudDownloadSharp,
  cloudUploadOutline,
  cloudUploadSharp,
  cloudDoneOutline,
  cloudDoneSharp,
  cloudOfflineOutline,
  cloudOfflineSharp,
  warningOutline,
  warningSharp,
  hourglassOutline,
  hourglassSharp,
  checkmarkCircleOutline,
  checkmarkCircleSharp,
  reloadOutline,
  reloadSharp,
  logoRss,
  colorWandOutline,
  searchOutline,
  barChartOutline,
  phonePortraitOutline,
  fileTrayFullOutline,
  cubeOutline,
  archiveOutline,
  documentTextOutline
} from 'ionicons/icons';
import Settings from './Settings.vue'
import ServerDetails from './ServerDetails.vue'
import List from './List.vue'
import About from './About.vue'
import TrackerHealth from './TrackerHealth.vue'
import Rss from './Rss.vue'
import Auto from './Auto.vue'
import Search from './Search.vue'
import Usage from './Usage.vue'
import Files from './Files.vue'
import { SpeedHistory } from '../services/SpeedHistory';
import Create from './Create.vue'
import Backups from './Backups.vue'
import Logs from './Logs.vue'
import Shortcuts from './Shortcuts.vue'
import { vpnHas } from '../services/Vpn'
import { setBadge, refreshPush } from '../services/Push'
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from "../services/UserSettings";
import { Locale } from "../services/Locale";
import { LocaleController } from "../services/LocaleController";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { SplashScreen } from '@capacitor/splash-screen';
import { Toast } from '@capacitor/toast';
import { Updates } from "../services/Updates";
import * as _ from 'lodash';

export default defineComponent({
  name: 'App',
  components: {
    List,
    IonApp, 
    IonContent, 
    IonIcon, 
    IonItem, 
    IonLabel, 
    IonList, 
    IonListHeader, 
    IonMenu, 
    IonMenuToggle, 
    IonSplitPane,
    IonInfiniteScroll, 
    IonInfiniteScrollContent
  },
  data() {
    return { 
      sharedState: UserSettings.state,
      privateState: {
        selectedServer:0,
        selectedFilter:0,
        selectedTracker:"",
        selectedIds:[] as Array<number>,
        selectedLabel:"",
        refresh:null as any,
        torrentList:[] as Array<any>,
        torrentFilters: [] as Array<any>,
        serverList: [] as Array<Record<string,unknown>>,
        displayTrackerCount: 0,
        fullTrackerList: [] as Record<string, any>[],
        swipeEnabled:true,
        trackerListOpened:false,
        connectionStatus:{
          connected:false,
          loading:true,
          error:"",
          sessionArguments:null as any,
        },
        filters: [
          {
            id:0,
            value:"all",
            label:() => Locale.filters.all,
            iosIcon: layersOutline,
            mdIcon: layersSharp
          },
          {
            id:1,
            value:"active",
            label:() => Locale.filters.active,
            iosIcon: flashOutline,
            mdIcon: flashSharp
          },
          {
            id:2,
            value:"downloading",
            label:() => Locale.filters.downloading,
            iosIcon: cloudDownloadOutline,
            mdIcon: cloudDownloadSharp
          },
          {
            id:3,
            value:"seeding",
            label:() => Locale.filters.seeding,
            iosIcon: cloudUploadOutline,
            mdIcon: cloudUploadSharp
          },
          {
            id:4,
            value:"completed",
            label:() => Locale.filters.completed,
            iosIcon: cloudDoneOutline,
            mdIcon: cloudDoneSharp
          },
          {
            id:5,
            value:"stopped",
            label:() => Locale.filters.stopped,
            iosIcon: cloudOfflineOutline,
            mdIcon: cloudOfflineSharp
          },
          {
            id:6,
            value:"error",
            label:() => Locale.error.error,
            iosIcon: warningOutline,
            mdIcon: warningSharp
          },
          {
            id:7,
            value:"queued",
            label:() => Locale.filters.queued,
            iosIcon: hourglassOutline,
            mdIcon: hourglassSharp
          },
          {
            id:8,
            value:"verifying",
            label:() => Locale.filters.verifying,
            iosIcon: reloadOutline,
            mdIcon: reloadSharp
          },
          {
            id:9,
            value:"selected",
            label:() => LocaleController.getPlural("selected",1),
            iosIcon: checkmarkCircleOutline,
            mdIcon: checkmarkCircleSharp
          }
        ]
      }
    }
  },
  provide() {
    return {
      connectionStatus: this.privateState.connectionStatus,
      serverCount: computed(() => this.privateState.serverList.length),
      torrentList: computed(() => this.privateState.torrentList),
      filter: computed(() => this.privateState.filters[this.privateState.selectedFilter].id),
      filterLabel: computed(() => {
        const base = this.privateState.filters[this.privateState.selectedFilter].label();
        const label = this.privateState.selectedLabel;
        if(!label) return base;
        return this.privateState.selectedFilter===0 ? label : base + " · " + label;
      }),
      filterIds: computed(() => this.activeIds)
    } 
  },
  setup() {
    return { 
      // Bound so webpack doesn't bundle it (served next to index.html)
      logoSrc: "./assets/icon/favicon.svg",
      Locale,
      LocaleController,
      Utils,
      serverOutline,
      serverSharp,
      pencilOutline,
      pencilSharp,
      addOutline,
      addSharp,
      caretDownOutline,
      pulseOutline,
      pulseSharp,
      pricetagOutline,
      pricetagSharp,
      caretDownSharp,
      settingsOutline,
      settingsSharp,
      logoRss,
      vpnHas
    }
  },
  watch: {
    colorScheme(val) {
      Utils.setTheme(val);
    },
    language() {
      LocaleController.setLanguage(UserSettings.getLanguage());
    },
    "privateState.serverList.length": async function() {
      if(this.privateState.selectedServer>=this.privateState.serverList.length){
        this.privateState.selectedServer=this.privateState.serverList.length-1;
      }
      if(this.privateState.selectedServer<0){
        this.privateState.serverList = await UserSettings.loadServerList();
        this.privateState.selectedServer = 0;
      }
      this.selectServer(this.privateState.selectedServer);
    }
  },
  async beforeCreate() {
    await UserSettings.loadSettings();
    this.privateState.selectedServer = UserSettings.state.selectedServer;
    Utils.registerMagnetLinkProtocol();
    if(UserSettings.state.language=="default"){
      await LocaleController.setLanguage(UserSettings.getLanguage());
    }
    await UserSettings.loadServerList()
      .then((result)=>{
        this.privateState.serverList = result;
        this.privateState.connectionStatus.loading=false;
      })
    SplashScreen.hide();
    document.body.classList.toggle("loading",false);

    Updates.watch(async (version: string) => {
      const text = Locale.formatString(Locale.updateAvailable, version) as string;
      // The VPN status loads in parallel: give it a moment to tell whether
      // the NAS can install the update itself.
      for (let i = 0; i < 20 && !Updates.canInstall(); i++) await new Promise((r) => setTimeout(r, 500));
      if (!Updates.canInstall()) {
        Toast.show({ text, duration: "long" });
        return;
      }
      const toast = await toastController.create({
        message: text,
        duration: 15000,
        position: "bottom",
        buttons: [
          { text: Locale.updateNow || "Update now", handler: () => { Updates.install(); this.openAboutModal(); } },
          { text: Locale.actions.cancel, role: "cancel" },
        ],
      });
      toast.present();
    });
  },
  created() {
    Utils.setTheme(this.sharedState.colorScheme);

    // Detect light/dark mode change from OS
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e: any) => {
        if (e.origin && e.origin !== window.location.origin)
          return;

        if(this.sharedState.colorScheme=="default"){
          Utils.setTheme(e.matches ? "dark" : "light");
        }
    });
  },
  mounted() {
    // Custom scrollbar for Web Browser and Electron
    Utils.customScrollbar(this.$refs.navigation);
    Utils.customScrollbar(this.$refs.trackers);
    
    Emitter.on('refresh', (clean: any) => { this.refresh(clean); });
    Emitter.on('add-server', this.addServer);
    Emitter.on('swipe-enabled', (value: any) => this.privateState.swipeEnabled=value );
    Emitter.on('about', this.openAboutModal);
    Emitter.on('tracker-health', this.openTrackerHealth);
    Emitter.on('rss-feeds', this.openRss);
    Emitter.on('open-tool', (id: any) => { this.openTool(id) });
    this.shortcutAction();
    Emitter.on('settings', this.openSettingsModal);
    Emitter.on('toggle-menu', () => { menuController.toggle("left") });
    this.swipeToOpenMenu();
    // Keep this device's notification sign-up current (and its worker running)
    setTimeout(() => { refreshPush().catch(() => undefined); }, 4000);
    // Back on screen: catch up straight away instead of waiting for the timer.
    document.addEventListener("visibilitychange", () => {
      if(!document.hidden && this.privateState.serverList.length>0 && !this.privateState.connectionStatus.loading) {
        this.getTorrents(false, true);
        Promise.resolve(TransmissionRPC.getSessionStats()).catch(() => { /* shown on the next round */ });
      }
    });
    Emitter.on('select-filter', (index: any) => {
      this.privateState.selectedFilter=index-1;
    })
    Emitter.on('select-server', (i: any) => { this.selectServer(i) })
  },
  computed: {
    colorScheme: function(): string {
      return this.sharedState.colorScheme
    },
    language: function(): string {
      return this.sharedState.language
    },
    // Labels in use, with how many torrents carry each
    labelList: function(): Array<{name: string, count: number}> {
      const counts: Record<string, number> = {};
      for(const t of this.privateState.torrentList as Array<any>){
        for(const l of (t.labels || [])) counts[l] = (counts[l] || 0) + 1;
      }
      return Object.keys(counts).sort((a, b) => a.localeCompare(b)).map((name) => ({ name, count: counts[name] }));
    },
    // Torrents the list is narrowed to: a label (live) or a tracker (snapshot)
    activeIds: function(): Array<number> {
      if(this.privateState.selectedLabel){
        return (this.privateState.torrentList as Array<any>)
          .filter((t) => (t.labels || []).includes(this.privateState.selectedLabel))
          .map((t) => t.id);
      }
      return this.privateState.selectedIds;
    },
    // Tools offered by the helper: only what the installed version has
    automationMenu: function(): Array<{ id: string; label: string; icon: string }> {
      const L: any = Locale;
      return [
        { id: 'rss', label: L.rss?.menu || 'RSS feeds', icon: logoRss, has: 'rss' },
        { id: 'auto', label: L.auto?.menu || 'Sorting & cleanup', icon: colorWandOutline, has: 'automation' },
        { id: 'search', label: L.indexerSearch?.menu || 'Search', icon: searchOutline, has: 'search' },
        { id: 'usage', label: L.usage?.menu || 'Usage', icon: barChartOutline, has: 'usage' },
        { id: 'shortcuts', label: L.shortcuts?.menu || 'Shortcuts & widget', icon: phonePortraitOutline, has: 'shortcuts' },
        { id: 'files', label: L.leftovers?.menu || 'Leftover files', icon: fileTrayFullOutline, has: 'orphans' },
        { id: 'create', label: L.create?.menu || 'Create a torrent', icon: cubeOutline, has: 'create-torrent' },
        { id: 'backups', label: L.backups?.menu || 'Backups', icon: archiveOutline, has: 'backup' },
        { id: 'logs', label: L.logs?.menu || 'Logs', icon: documentTextOutline, has: 'logs' },
      ].filter((m) => vpnHas(m.has));
    },
    trackerList: function(): Record<string, any>[] {
      return this.sharedState.showTrackerList ? this.privateState.fullTrackerList : this.privateState.fullTrackerList.slice(0, this.privateState.displayTrackerCount)
    }
  },
  methods: {
    serverStatus(i: number): string {
      if (this.privateState.selectedServer !== i) return "idle";
      const c = this.privateState.connectionStatus;
      if (c.loading) return "connecting";
      return c.error ? "error" : "online";
    },
    serverStatusLabel(i: number): string {
      const status = this.serverStatus(i);
      const c = this.privateState.connectionStatus;
      if (status == "error") return c.error;
      if (status == "online") return Locale.connection;
      return "";
    },

    addServer(e: any=null) {
      this.openServerDetailsModal(this.privateState.serverList.length,e,true);
    },

    setRefreshInterval() {
      clearInterval(this.privateState.refresh);
      this.privateState.refresh = setInterval(() => {
        // Nothing is polled while the page is hidden (another tab, the phone
        // locked, the app in the background): it's caught up on return.
        if(document.hidden) return;
        if(!this.privateState.connectionStatus.loading && this.privateState.connectionStatus.error=="") { 
          this.getTorrents(false, true)
        }
      },this.sharedState.refreshInterval*1000);
    },

    refresh(clean=false) {
      if(this.privateState.serverList.length>0) {
        this.setRefreshInterval();
        this.getTorrents(clean, false);
      }
    },

    openTrackerList(e: Event) {
      e.stopPropagation();
      this.privateState.trackerListOpened=true;
      this.displayTrackers();
    },

    closeTrackerList() {
      this.privateState.trackerListOpened=false;
      this.privateState.displayTrackerCount=0;
    },

    displayTrackers(ev?: any) {
      this.privateState.displayTrackerCount += Math.round(window.innerHeight/48);

      if(ev){
        ev.target.complete();
      }
    },

    getTorrentFilters() {
      this.privateState.torrentFilters = [];
      // A Set: looking ids up in the list was quadratic (4 million steps per
      // refresh with 2,000 torrents).
      const active = new Set(this.activeIds);
      this.privateState.torrentList.forEach((torrent: Record<string,any>) => {
        if(active.size==0 || active.has(torrent.id)) {
          Utils.getTorrentFilters(torrent).forEach((filter) => {
            this.privateState.torrentFilters[filter] = this.privateState.torrentFilters[filter] ? this.privateState.torrentFilters[filter]+1 : 1;
          })
        }
        
      });
    },

    selectLabel(name: string){
      // Clicking the selected label again shows everything
      this.privateState.selectedLabel = this.privateState.selectedLabel===name ? "" : name;
      this.privateState.selectedTracker = "";
      this.privateState.selectedIds = [];
      this.getTorrentFilters();
    },

    selectTracker(tracker?: Record<string,any>){
      this.privateState.selectedLabel = "";
      if(tracker){
        this.privateState.selectedTracker=tracker.announce
        this.privateState.selectedIds=tracker.ids
      }
      else {
        this.privateState.selectedTracker=""
        this.privateState.selectedIds=[];
      }
      this.closeTrackerList();
      this.getTorrentFilters();
    },

    getTrackerList() {
      return TransmissionRPC.persistentData ? TransmissionRPC.persistentData.trackers : []
    },

    async openSettingsModal() {
      const modal = await modalController
        .create({
          component: Settings,
          cssClass: 'settings'
        })
      modal.onDidDismiss()
        .then(() => {
          this.refresh(false)
        })
      return modal.present();
    },

    /**
     * Swipe right anywhere on the page opens the side menu on phones. Ionic's
     * own gesture only starts at the screen's left edge, which Safari on
     * iPhone keeps for its Back gesture.
     */
    swipeToOpenMenu() {
      const main = document.getElementById("main-content");
      if (!main) return;
      let x0 = 0, y0 = 0, t0 = 0, track = false;
      // Places where a sideways drag means something else
      const busy = (el: EventTarget | null) => !!(el as Element | null)?.closest?.(
        "input, textarea, select, ion-input, ion-textarea, ion-range, ion-toggle, ion-segment, ion-select, " +
        ".files, .piece-map, .speed-graph, canvas, [data-no-swipe]"
      ) || hasSideScroll(el as Element | null);
      const hasSideScroll = (el: Element | null): boolean => {
        for (let e = el; e && e !== main; e = e.parentElement) {
          const cs = getComputedStyle(e);
          if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 2 && e.scrollLeft > 0) return true;
        }
        return false;
      };
      main.addEventListener("touchstart", (e: TouchEvent) => {
        track = false;
        if (e.touches.length !== 1 || !this.privateState.swipeEnabled) return;
        if (document.querySelector("ion-split-pane.split-pane-visible")) return; // menu always shown
        if (document.querySelector("ion-modal:not(.overlay-hidden), ion-popover:not(.overlay-hidden), ion-action-sheet:not(.overlay-hidden), ion-alert:not(.overlay-hidden)")) return;
        if (busy(e.target)) return;
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); track = true;
      }, { passive: true });
      main.addEventListener("touchmove", async (e: TouchEvent) => {
        if (!track) return;
        const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
        if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { track = false; return; } // scrolling the list
        if (dx < -12) { track = false; return; } // a swipe left
        // Clearly sideways and far enough (or quick): open
        if (dx > 70 && Math.abs(dy) < dx * 0.5 && Date.now() - t0 < 800) {
          track = false;
          if (!(await menuController.isOpen("left"))) menuController.open("left");
        }
      }, { passive: true });
      main.addEventListener("touchend", () => { track = false; }, { passive: true });
      main.addEventListener("touchcancel", () => { track = false; }, { passive: true });
    },

    /** Home Screen icon shortcuts (long-press the icon): ?action=… */
    shortcutAction() {
      const url = new URL(window.location.href);
      const action = url.searchParams.get('action');
      if (!action) return;
      url.searchParams.delete('action');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      // After the first list has loaded.
      let tries = 0;
      const go = () => {
        if (!this.privateState.connectionStatus.connected && tries++ < 40) { setTimeout(go, 250); return; }
        if (action === 'magnet') Emitter.emit('add-magnet');
        else if (action === 'search') this.openTool('search');
        else if (action === 'pause') Emitter.emit('all-action', 'stop');
        else if (action === 'resume') Emitter.emit('all-action', 'start');
      };
      setTimeout(go, 300);
    },
    async openTool(id: string) {
      if (id === 'rss') return this.openRss();
      this.closeTrackerList();
      const component = ({ auto: Auto, search: Search, usage: Usage, shortcuts: Shortcuts, files: Files, create: Create, backups: Backups, logs: Logs } as any)[id];
      if (!component) return;
      const modal = await modalController.create({ component });
      modal.onDidDismiss().then(() => this.refresh(true));
      return modal.present();
    },

    async openRss() {
      this.closeTrackerList();
      const modal = await modalController.create({ component: Rss });
      modal.onDidDismiss().then(() => this.refresh(true));
      return modal.present();
    },

    async openTrackerHealth() {
      this.closeTrackerList();
      const modal = await modalController.create({ component: TrackerHealth });
      modal.onDidDismiss().then(() => this.refresh(true));
      return modal.present();
    },

    async openAboutModal() {
      const modal = await modalController
        .create({
          component: About
        })
      modal.onDidDismiss()
        .then(() => {
          this.refresh(false)
        })
      return modal.present();
    },

    async openServerDetailsModal(serverId: number,e: any, add=false) {
      if(e){
        e.stopPropagation();
      }
      menuController.close("left")
      const modal = await modalController
        .create({
          component: ServerDetails,
          componentProps: {
            serverList:this.privateState.serverList,
            serverId:serverId,
            add:add
          }
        })
      modal.onDidDismiss()
        .then(() => {
          this.refresh(false)
        })
      return modal.present();
    },

    selectServer(serverId=0) {
      Emitter.emit("clear-selection");
      UserSettings.setValue("selectedServer",serverId,true);
      this.privateState.torrentList=[];
      this.privateState.selectedIds=[];
      this.privateState.selectedTracker="";
      this.privateState.selectedLabel="";
      this.privateState.selectedServer=serverId;
      this.privateState.connectionStatus.error="";
      this.privateState.connectionStatus.loading=true;
      this.privateState.connectionStatus.connected=false;
      TransmissionRPC.setServer(this.privateState.serverList[serverId], this.sharedState.timeout)
        .then((response) => {
          this.privateState.connectionStatus.sessionArguments = response;
          this.setRefreshInterval();
          this.getTorrents(true);
          TransmissionRPC.getPersistentData('trackers').then(trackers => this.privateState.fullTrackerList=trackers);
        })
        .catch((error) => {
          if(error.message){
            this.privateState.connectionStatus.loading=false;
            this.privateState.connectionStatus.error=error.message;
          }
        })
    },

    async getTorrents(clean=false, refresh=false) {
      const isModalOpened = await modalController.getTop();
      if(!isModalOpened || clean){
        this.privateState.connectionStatus.loading=true;
        if(clean){
          this.setRefreshInterval();
          this.privateState.connectionStatus.error="";
          this.privateState.torrentList=[];
        }
        TransmissionRPC.getTorrents((refresh && !clean))
          .then((response: Record<string,Array<any>>) => {
            this.privateState.connectionStatus.error="";
            this.privateState.connectionStatus.connected=true;
            this.parseTorrentListResponse(response, clean, refresh);
          })
          .catch((error) => {
            if(error.message){
              this.privateState.connectionStatus.connected=false;
              this.privateState.connectionStatus.error=error.message;
              this.privateState.torrentList=[];
            }
          })
          .then(() => {
            this.privateState.connectionStatus.loading=false;
          })
      }
    },

    // The app icon's number: torrents downloading right now
    updateBadge() {
      if (!UserSettings.state.iconBadge) return;
      let n = 0;
      for (const t of this.privateState.torrentList as Array<any>) if (t.status === 4) n++;
      setBadge(n);
    },

    parseTorrentListResponse(response: Record<string,Array<any>>, clean: boolean, refresh: boolean) {
      SpeedHistory.record(response.torrents || [], refresh);
      if(refresh){
        this.privateState.torrentList = _.unionBy(response.torrents, this.privateState.torrentList, 'id');
        if(response.removed.length>0){
          const gone = new Set(response.removed);
          this.privateState.torrentList = this.privateState.torrentList.filter((torrent: any) => !gone.has(torrent.id));
        }
        if(response.torrents.length>0 || response.removed.length>0){
          this.getTorrentFilters();
          this.updateBadge();
        }
      }
      else {
        this.privateState.torrentList = response.torrents;
        this.getTorrentFilters();
        this.updateBadge();
      }
    }
  }
});
</script>

<style scoped>
#logo span {
  color:var(--ion-color-primary);
}

.separator {
  border-bottom: 1px solid var(--ion-color-step-150, #d7d8da);
}

ion-menu.menu-pane-visible {
  max-width: 304px;
}

ion-note {
  display: inline-block;
  font-size: 16px;

  color: var(--ion-color-medium-shade);
}

ion-item.selected {
  --color: var(--ion-color-primary);
}
</style>
