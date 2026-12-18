<template>
  <ion-app>
    <ion-split-pane contentId="main-content" :disabled="!sharedState.expandMenu">
      <ion-menu contentId="main-content" type="overlay" menu-id="left" :swipeGesture="privateState.swipeEnabled && !privateState.menuOpen" v-on:ionDidClose="privateState.menuOpen=false; closeTrackerList()" v-on:ionDidOpen="privateState.menuOpen=true; Utils.pushState()">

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
                <ion-icon slot="end" class="edit" :ios="pencilOutline" :md="pencilOutline" @click="openServerDetailsModal(i,$event)" @keydown.enter.prevent="openServerDetailsModal(i,$event)" @keydown.space.prevent="openServerDetailsModal(i,$event)" role="button" tabindex="0" :aria-label="Locale.serverDetails" :title="Locale.serverDetails"></ion-icon>
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle :auto-hide="false">
              <ion-item @click="addServer($event)" class="hydrated" lines="none" :detail="false" button>
                <ion-icon slot="start" :ios="addOutline" :md="addOutline"></ion-icon>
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
                  <ion-icon :ios="caretDownOutline" :md="caretDownOutline"></ion-icon>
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
                <ion-icon slot="start" :ios="pricetagOutline" :md="pricetagOutline"></ion-icon>
                <ion-label>{{ l.name }}</ion-label>
                <span slot="end" class="count">{{ l.count }}</span>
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
                <ion-icon slot="start" :ios="pulseOutline" :md="pulseOutline"></ion-icon>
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
import { defineComponent,computed,toRaw } from 'vue';
import { 
  modalController,
  toastController,
  menuController,
  isPlatform,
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
  flashOutline,
  cloudDownloadOutline,
  cloudUploadOutline,
  cloudDoneOutline,
  cloudOfflineOutline,
  warningOutline,
  hourglassOutline,
  checkmarkCircleOutline,
  reloadOutline,
  logoRss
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
import { Live } from "../services/Live";
import { Disk } from "../services/Disk";
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from "../services/UserSettings";
import { Locale } from "../services/Locale";
import { LocaleController } from "../services/LocaleController";
import { FileHandler } from '../services/FileHandler';
import { Utils, themeState, logoFor } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { SplashScreen } from '@capacitor/splash-screen';
import { Toast } from '@capacitor/toast';
import { Updates } from "../services/Updates";

/** A torrent-list request is on its way; when the list was last handed over. */
let pollBusy = false, lastListAt = 0, pollSeq = 0, pendingFull = false;
let liveMissed = false; // live changes that came during a load
let shortWarned = false; // "won't fit" told once per opening

// The list as last seen, kept on this device so the app opens with it at
// once (and shows it while the NAS can't be reached). Saved at most once a
// minute and when the app goes to the background.
const SNAP = (server: number) => 'transmissionic.snapshot.' + location.origin + '.' + server;
let snapTimer: ReturnType<typeof setTimeout> | undefined;
let snapGet: (() => { server: number, list: any[] }) | null = null;
function saveSnapshot() {
  snapTimer = undefined;
  if (!snapGet) return;
  const { server, list } = snapGet();
  if (!list.length) return;
  try { localStorage.setItem(SNAP(server), JSON.stringify({ at: Date.now(), list: list.slice(0, 5000) })); } catch (e) { /* too big or storage off */ }
}
function queueSnapshot(get: () => { server: number, list: any[] }) {
  snapGet = get;
  if (!snapTimer) snapTimer = setTimeout(saveSnapshot, 60000);
}
function loadSnapshot(server: number): any[] {
  try { const s = JSON.parse(localStorage.getItem(SNAP(server)) || 'null'); return s && Array.isArray(s.list) ? s.list : []; } catch (e) { return []; }
}
function dropSnapshot(server: number) {
  try { localStorage.removeItem(SNAP(server)); } catch (e) { /* nothing kept */ }
}
function snapshotAt(server: number): number {
  try { const s = JSON.parse(localStorage.getItem(SNAP(server)) || 'null'); return (s && s.at) || 0; } catch (e) { return 0; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && snapTimer) { clearTimeout(snapTimer); saveSnapshot(); } });

/** Retries after the server couldn't be reached: how many, since when. */
const retryState = { n: 0, at: 0, failing: false };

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
        menuOpen:false,
        trackerListOpened:false,
        connectionStatus:{
          connected:false,
          loading:true,
          error:"",
          sessionArguments:null as any,
          offlineSince:0, // showing a list that isn't current (since when)
        },
        filters: [
          {
            id:0,
            value:"all",
            label:() => Locale.filters.all,
            iosIcon: layersOutline,
            mdIcon: layersOutline
          },
          {
            id:1,
            value:"active",
            label:() => Locale.filters.active,
            iosIcon: flashOutline,
            mdIcon: flashOutline
          },
          {
            id:2,
            value:"downloading",
            label:() => Locale.filters.downloading,
            iosIcon: cloudDownloadOutline,
            mdIcon: cloudDownloadOutline
          },
          {
            id:3,
            value:"seeding",
            label:() => Locale.filters.seeding,
            iosIcon: cloudUploadOutline,
            mdIcon: cloudUploadOutline
          },
          {
            id:4,
            value:"completed",
            label:() => Locale.filters.completed,
            iosIcon: cloudDoneOutline,
            mdIcon: cloudDoneOutline
          },
          {
            id:5,
            value:"stopped",
            label:() => Locale.filters.stopped,
            iosIcon: cloudOfflineOutline,
            mdIcon: cloudOfflineOutline
          },
          {
            id:6,
            value:"error",
            label:() => Locale.error.error,
            iosIcon: warningOutline,
            mdIcon: warningOutline
          },
          {
            id:7,
            value:"queued",
            label:() => Locale.filters.queued,
            iosIcon: hourglassOutline,
            mdIcon: hourglassOutline
          },
          {
            id:8,
            value:"verifying",
            label:() => Locale.filters.verifying,
            iosIcon: reloadOutline,
            mdIcon: reloadOutline
          },
          {
            id:9,
            value:"selected",
            label:() => LocaleController.getPlural("selected",1),
            iosIcon: checkmarkCircleOutline,
            mdIcon: checkmarkCircleOutline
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
      filterIds: computed(() => this.activeIds),
      // The filters as chips under the list's header on phones: the same as
      // the side menu's, with their counts, without opening the menu.
      filterChips: computed(() => this.privateState.filters
        .map((f: any, index: number) => ({ index, id: f.id, label: f.label(), count: this.privateState.torrentFilters[f.id] || 0,
          selected: this.privateState.selectedFilter === index, alert: f.id === 6 && this.privateState.torrentFilters[f.id] > 0 }))
        .filter((c: any) => c.id <= 5 || c.count > 0 || c.selected))
    } 
  },
  setup() {
    return { 
      // Bound so webpack doesn't bundle it (served next to index.html)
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
    // The language and the server list load side by side, not one after
    // the other: the list shows sooner.
    await Promise.all([
      UserSettings.state.language=="default" ? LocaleController.setLanguage(UserSettings.getLanguage()) : Promise.resolve(),
      UserSettings.loadServerList()
        .then((result)=>{
          this.privateState.serverList = result;
          this.privateState.connectionStatus.loading=false;
        }),
    ]);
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
    
    // Torrents named by hash in changes (see TransmissionRPC.rpcCall).
    TransmissionRPC.hashesOf = (ids: number[]) => {
      const m = new Map<number, string>();
      for (const t of toRaw(this.privateState.torrentList) as any[]) m.set(t.id, t.hashString);
      return ids.map((id) => m.get(id));
    };
    Emitter.on('refresh', (clean: any) => { this.refresh(clean); });
    // Offline: what was started, stopped or added waits, and goes when the NAS answers.
    Emitter.on('queued', () => {
      Toast.show({ text: (Locale as any).queuedOffline || "Can't reach the NAS: it's sent as soon as it answers", duration: "short" });
    });
    Emitter.on('queue-sent', (n: any) => {
      Toast.show({ text: Locale.formatString((Locale as any).queueSent || "Sent what waited ({0})", String(n)) as string, duration: "short" });
      this.getTorrents(false, false);
    });
    Emitter.on('add-server', this.addServer);
    Emitter.on('swipe-enabled', (value: any) => this.privateState.swipeEnabled=value );
    Emitter.on('about', this.openAboutModal);
    Emitter.on('tracker-health', this.openTrackerHealth);
    Emitter.on('rss-feeds', this.openRss);
    Emitter.on('open-tool', (id: any) => { this.openTool(id) });
    Emitter.on('open-search', () => { if (vpnHas('search')) this.openTool('search'); });
    this.shortcutAction();
    Emitter.on('settings', this.openSettingsModal);
    Emitter.on('toggle-menu', () => { menuController.toggle("left") });
    this.swipeToOpenMenu();
    this.swipeToCloseMenu();
    this.noEdgeBack();
    // Keep this device's notification sign-up current (and its worker running)
    setTimeout(() => { refreshPush().catch(() => undefined); }, 4000);
    // Back on screen: catch up straight away instead of waiting for the timer.
    let hiddenAt = 0;
    document.addEventListener("visibilitychange", () => {
      if(document.hidden) { hiddenAt = Date.now(); return; }
      if(this.privateState.serverList.length>0 && !this.privateState.connectionStatus.loading && !pollBusy) {
        // Transmission only reports what changed in the last minute: after a
        // longer absence (or an error) the whole list is fetched again.
        const away = Date.now() - hiddenAt > 45000;
        const partial = !away && this.privateState.connectionStatus.error=="" && this.privateState.torrentList.length>0;
        this.getTorrents(false, partial);
        Promise.resolve(TransmissionRPC.getSessionStats()).catch(() => { /* shown on the next round */ });
      }
    });
    Emitter.on('select-filter', (index: any) => {
      this.privateState.selectedFilter=index-1;
    })
    Emitter.on('select-server', (i: any) => { this.selectServer(i) })
  },
  computed: {
    // The logo for the app's theme (its own setting, not only the system's).
    logoSrc(): string { return logoFor(themeState.dark); },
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
      // How the retries stand is kept outside this timer, which is started
      // afresh along the way.
      const rt = retryState;
      this.privateState.refresh = setInterval(() => {
        // Nothing is polled while the page is hidden (another tab, the phone
        // locked, the app in the background): it's caught up on return.
        if(document.hidden) return;
        const st = this.privateState.connectionStatus;
        if(st.loading || pollBusy) return;
        if(st.error=="") {
          rt.n = 0; rt.failing = false;
          // Transmissionist sends what changes: nothing to ask meanwhile.
          if(Live.healthy()) return;
          this.getTorrents(false, true)
          return;
        }
        if(!rt.failing) { rt.failing = true; rt.at = Date.now(); } // the first wait starts when the error appears
        // Not reachable: tried again on its own (after 10 s, 20 s, 40 s,
        // then every minute), so the list comes back without a tap.
        if(Date.now() - rt.at >= Math.min(60, 10 * Math.pow(2, rt.n)) * 1000) {
          rt.at = Date.now(); rt.n++;
          if(st.sessionArguments) this.getTorrents(false, false)
          else this.selectServer(Number(this.privateState.selectedServer) || 0);
        }
      },Math.max(1, Number(this.sharedState.refreshInterval) || 5)*1000);
    },

    refresh(clean=false) {
      if(this.privateState.serverList.length>0) {
        this.setRefreshInterval();
        this.getTorrents(clean, false);
        this.startLive();
      }
    },

    // Live updates through Transmissionist (see Live.ts); the timer above
    // stays as the fallback and takes over whenever the stream is quiet.
    startLive() {
      if(!TransmissionRPC.sameOriginRpc()) { Live.stop(); return; }
      Live.start(TransmissionRPC.listFields(), Math.max(1, Number(this.sharedState.refreshInterval) || 5), {
        changes: (c) => {
          // A load is under way: asked again for what changed once it's back
          // (its answer could be older than these rows).
          if(pollBusy) { liveMissed = true; return; }
          // Showing a list that isn't current (or after an error): the whole
          // list first, which also sends what waited offline.
          if(this.privateState.connectionStatus.offlineSince || this.privateState.connectionStatus.error) {
            this.getTorrents(false, false);
            return;
          }
          this.privateState.connectionStatus.error="";
          this.privateState.connectionStatus.connected=true;
          this.parseTorrentListResponse(c as any, false, true);
        },
        resync: () => { this.getTorrents(false, true); },
        trouble: () => { this.getTorrents(false, true); },
      });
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
      // Counted in a plain array and handed over once: counting straight
      // into the reactive one cost 5,000 tracked writes per refresh.
      const counts: number[] = [];
      // A Set: looking ids up in the list was quadratic (4 million steps per
      // refresh with 2,000 torrents).
      const active = new Set(this.activeIds);
      for(const torrent of toRaw(this.privateState.torrentList) as Array<Record<string,any>>){
        if(active.size==0 || active.has(torrent.id)) {
          for(const filter of Utils.getTorrentFilters(torrent)) counts[filter] = (counts[filter] || 0) + 1;
        }
      }
      this.privateState.torrentFilters = counts;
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
          // What was changed is kept without a second tap, and takes effect
          // now: sensible limits first (an empty or zero interval would
          // mean requests back to back, a zero timeout none that succeed).
          const n = (v: any, min: number, def: number) => { const x = Number(v); return Number.isFinite(x) && x >= min ? x : (x > 0 ? min : def); };
          this.sharedState.refreshInterval = n(this.sharedState.refreshInterval, 1, 5);
          this.sharedState.timeout = n(this.sharedState.timeout, 2, 10);
          if(TransmissionRPC.options) TransmissionRPC.options.timeout = this.sharedState.timeout;
          UserSettings.saveSettings();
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

    /**
     * Safari on iPhone (also the Home Screen app) takes a swipe that starts
     * at the screen's left edge as Back: a swipe meant to open the side menu
     * went back instead. A touch that starts that close to the edge is kept
     * from Safari (the menu still opens from it); a plain tap there still
     * taps what's under it. (Only the left edge: the right one is where a
     * thumb scrolls the list. iPhone and iPad only.)
     */
    noEdgeBack() {
      if (!isPlatform("ios")) return; // (Android's Back can't be kept from a page)
      const EDGE = 24;
      let tap: { el: HTMLElement, x: number, y: number, t: number } | null = null;
      document.addEventListener("touchstart", (e: TouchEvent) => {
        tap = null;
        // (Not cancelable while the list still glides: that tap only stops it)
        if (e.touches.length !== 1 || !e.cancelable) return;
        const x = e.touches[0].clientX;
        if (x > EDGE) return;
        // The element really touched, also inside Ionic's own parts
        const el = (e.composedPath?.()[0] ?? e.target) as HTMLElement;
        // Text fields and pickers keep their own handling
        if (el.closest?.("input, textarea, select, [contenteditable]")) return;
        // On a page or dialog over the list, Back closes it, as before
        if (document.querySelector("ion-split-pane.split-pane-visible, ion-modal:not(.overlay-hidden), ion-popover:not(.overlay-hidden), ion-action-sheet:not(.overlay-hidden), ion-alert:not(.overlay-hidden)")) return;
        e.preventDefault();
        if (!e.defaultPrevented) return;
        tap = { el, x, y: e.touches[0].clientY, t: Date.now() };
      }, { passive: false, capture: true });
      document.addEventListener("touchmove", (e: TouchEvent) => {
        if (tap && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap = null;
      }, { passive: true, capture: true });
      document.addEventListener("touchend", () => {
        const t = tap; tap = null;
        // (The tap's own click was cancelled with the swipe)
        if (t && Date.now() - t.t < 600 && t.el?.isConnected) t.el.click?.();
      }, { passive: true, capture: true });
      document.addEventListener("touchcancel", () => { tap = null; }, { passive: true, capture: true });
    },

    /**
     * While the side menu is open, Ionic's own drag is off (switched once the
     * menu is fully open or closed, as Ionic can't change it mid-animation;
     * it also caught
     * slanted swipes, so scrolling the menu moved it sideways). The menu
     * scrolls only up and down, and a clearly sideways swipe left closes it.
     */
    swipeToCloseMenu() {
      const menu = document.querySelector("ion-menu") as HTMLElement | null; // the only one
      if (!menu) return;
      let x0 = 0, y0 = 0, t0 = 0, track = false;
      menu.addEventListener("touchstart", (e: TouchEvent) => {
        track = e.touches.length === 1 && !document.querySelector("ion-split-pane.split-pane-visible");
        if (!track) return;
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
      }, { passive: true });
      menu.addEventListener("touchmove", (e: TouchEvent) => {
        if (!track) return;
        const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
        if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { track = false; return; } // scrolling the menu
        if (dx > 12) { track = false; return; } // a swipe right
        if (-dx > 70 && Math.abs(dy) < -dx * 0.5 && Date.now() - t0 < 800) {
          track = false;
          menuController.close("left");
        }
      }, { passive: true });
      menu.addEventListener("touchend", () => { track = false; }, { passive: true });
      menu.addEventListener("touchcancel", () => { track = false; }, { passive: true });
    },

    /** Home Screen icon shortcuts (long-press the icon): ?action=… */
    shortcutAction() {
      const url = new URL(window.location.href);
      // Shared to the app from another one (Android): a magnet link or a link
      // to a .torrent file anywhere in what was shared is added.
      const shared = ['share_url', 'share_text', 'share_title'].map((k) => url.searchParams.get(k) || '').join(' ').trim();
      if (shared) {
        ['share_url', 'share_text', 'share_title'].forEach((k) => url.searchParams.delete(k));
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        const magnet = /magnet:\?[^\s"'<>]+/i.exec(shared)?.[0];
        const link = /https?:\/\/[^\s"'<>]+/i.exec(shared)?.[0];
        let tries = 0;
        const add = () => {
          if (!this.privateState.connectionStatus.connected && tries++ < 40) { setTimeout(add, 250); return; }
          if (magnet) FileHandler.readHashOrMagnet(magnet);
          else if (link) FileHandler.readURL(link).catch((e: any) => Utils.responseToast(e?.message || ''));
          else Utils.responseToast((Locale as any).pasteNothing || 'No magnet link, hash or .torrent link');
        };
        setTimeout(add, 300);
      }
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
      modal.onDidDismiss().then(() => this.refresh(false));
      return modal.present();
    },

    async openRss() {
      this.closeTrackerList();
      const modal = await modalController.create({ component: Rss });
      modal.onDidDismiss().then(() => this.refresh(false));
      return modal.present();
    },

    async openTrackerHealth() {
      this.closeTrackerList();
      const modal = await modalController.create({ component: TrackerHealth });
      modal.onDidDismiss().then(() => this.refresh(false));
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
      Live.stop(); // the old server's stream: started again once this one answers
      // Reconnecting to the same server (after it couldn't be reached) keeps
      // the selection and a removal still waiting for Undo.
      const other = Number(UserSettings.state.selectedServer) !== Number(serverId) || this.privateState.serverList.length == 0;
      if(other){
        Emitter.emit("clear-selection");
        Emitter.emit("server-changed");
      }
      UserSettings.setValue("selectedServer",serverId,true);
      // The list as last seen, straight away; the server's own follows.
      this.privateState.torrentList = other ? [] : (this.privateState.torrentList.length ? this.privateState.torrentList : loadSnapshot(serverId));
      this.privateState.selectedIds=[];
      this.privateState.selectedTracker="";
      this.privateState.selectedLabel="";
      this.privateState.selectedServer=serverId;
      this.privateState.connectionStatus.error="";
      this.privateState.connectionStatus.loading=true;
      // With a saved list it shows at once (marked as not current until the
      // server answers); without one, the "connecting" page.
      this.privateState.connectionStatus.connected=this.privateState.torrentList.length>0;
      this.privateState.connectionStatus.offlineSince=this.privateState.torrentList.length>0 ? (snapshotAt(serverId) || Date.now()) : 0;
      TransmissionRPC.setServer(this.privateState.serverList[serverId], this.sharedState.timeout)
        .then((response) => {
          this.privateState.connectionStatus.sessionArguments = response;
          this.setRefreshInterval();
          this.getTorrents(true);
          this.startLive();
          TransmissionRPC.getPersistentData('trackers').then(trackers => this.privateState.fullTrackerList=trackers);
        })
        .catch((error) => {
          this.privateState.connectionStatus.sessionArguments = null; // not signed in yet: the retry starts here again
          this.setRefreshInterval();
          if(error.message){
            this.privateState.connectionStatus.loading=false;
            this.privateState.connectionStatus.error=error.message;
            if(this.privateState.torrentList.length==0) this.privateState.connectionStatus.connected=false;
          }
        })
    },

    async getTorrents(clean=false, refresh=false) {
      const isModalOpened = await modalController.getTop();
      // One request at a time; a whole-list load asked for meanwhile (after
      // an edit) follows as soon as the current one is back.
      if(pollBusy && !clean){ if(!refresh) pendingFull = true; return; }
      if(!isModalOpened || clean){
        pollBusy = true;
        const mine = ++pollSeq;
        // The spinner and the "connecting" dot only for a full load, not for
        // every refresh (the side menu redrew twice per refresh).
        if(!refresh) this.privateState.connectionStatus.loading=true;
        if(clean){
          this.setRefreshInterval();
          this.privateState.connectionStatus.error="";
          // The list stays until the new one is here (the saved one at start).
        }
        TransmissionRPC.getTorrents((refresh && !clean))
          .then((response: Record<string,Array<any>>) => {
            this.privateState.connectionStatus.error="";
            this.privateState.connectionStatus.connected=true;
            this.privateState.connectionStatus.offlineSince=0;
            this.parseTorrentListResponse(response, clean, refresh);
            TransmissionRPC.flushQueue().catch(() => undefined);
          })
          .catch((error) => {
            if(error.message){
              this.privateState.connectionStatus.error=error.message;
              // Signed out or refused: nothing of the list is kept or shown,
              // and what waited isn't sent.
              if(/401|403|Authentication/.test(error.message)){
                this.privateState.torrentList=[];
                this.privateState.connectionStatus.connected=false;
                this.privateState.connectionStatus.offlineSince=0;
                dropSnapshot(Number(this.privateState.selectedServer) || 0);
                TransmissionRPC.clearQueue();
              }
              // A list to show (the last one seen): it stays, marked as
              // not current, instead of the "can't connect" page.
              else if(this.privateState.torrentList.length>0){
                this.privateState.connectionStatus.connected=true;
                if(!this.privateState.connectionStatus.offlineSince) this.privateState.connectionStatus.offlineSince = lastListAt || Date.now();
              } else {
                this.privateState.connectionStatus.connected=false;
              }
            }
          })
          .then(() => {
            if(mine !== pollSeq) return; // a newer load has taken over
            pollBusy = false;
            this.privateState.connectionStatus.loading=false;
            if(pendingFull){ pendingFull = false; liveMissed = false; this.getTorrents(false, false); }
            else if(liveMissed){ liveMissed = false; this.getTorrents(false, true); }
          })
      }
    },

    // The app icon's number: torrents downloading right now
    updateBadge() {
      Disk.update(this.privateState.torrentList as any[]);
      if (Disk.short() && !shortWarned) {
        shortWarned = true;
        Toast.show({ text: Locale.formatString((Locale as any).diskShort || "The downloads under way need {0}, only {1} is free", Utils.formatBytes(Disk.state.needed) as string, Utils.formatBytes(Disk.state.free) as string) as string, duration: "long" });
      }
      if (!UserSettings.state.iconBadge) return;
      let n = 0;
      for (const t of this.privateState.torrentList as Array<any>) if (t.status === 4) n++;
      setBadge(n);
    },

    parseTorrentListResponse(response: Record<string,Array<any>>, clean: boolean, refresh: boolean) {
      queueSnapshot(() => ({ server: Number(this.privateState.selectedServer) || 0, list: toRaw(this.privateState.torrentList) as any[] }));
      // A refresh that came back as the whole list (the folders and trackers
      // had to be rebuilt) is taken as the whole list.
      refresh = refresh && Array.isArray(response.removed);
      SpeedHistory.record(response.torrents || [], refresh);
      if(refresh){
        const changed = response.torrents.length>0 || response.removed.length>0;
        // Nothing changed: the list is left as it is (re-filtering and
        // re-sorting thousands of rows for nothing), but still refreshed
        // now and then, as "Active" depends on the time.
        if(!changed && Date.now() - lastListAt < 30000) return;
        lastListAt = Date.now();
        const gone = new Set(response.removed);
        const fresh = new Map<number, any>();
        for(const t of response.torrents) fresh.set(t.id, t);
        const list: any[] = [...response.torrents];
        for(const t of toRaw(this.privateState.torrentList) as any[]){
          if(!fresh.has(t.id) && !gone.has(t.id)) list.push(t);
        }
        this.privateState.torrentList = list;
        if(changed){
          this.getTorrentFilters();
          this.updateBadge();
        }
      }
      else {
        lastListAt = Date.now();
        this.privateState.torrentList = response.torrents;
        // The side menu's trackers, as rebuilt with the last whole list.
        TransmissionRPC.getPersistentData('trackers').then((trackers: any) => this.privateState.fullTrackerList = trackers).catch(() => undefined);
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
