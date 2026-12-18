<template>
  <ion-page>

    <ion-header :translucent="true">
      <ion-toolbar>
        <template v-if="!privateState.viewSearch">
          <ion-buttons slot="start">
            <ion-menu-button></ion-menu-button>
          </ion-buttons>
          <ion-title id="page-title">
            <span class="title-text">{{ filterLabel }}</span>
            <span v-if="connectionStatus.connected" class="title-meta">
              {{ torrentSelectedList.length }}
              {{ LocaleController.getPlural("torrent",torrentSelectedList.length) }}
              · {{ Utils.formatBytes(totalSize) }}
            </span>
          </ion-title>
          <ion-buttons slot="end">
            <ion-searchbar
              class="inline-search"
              v-model="privateState.search"
              :placeholder="Locale.search"
              :debounce="150"
              show-clear-button="focus">
            </ion-searchbar>
            <ion-button class="add-toggle" @click="openAddMenu($event)" fill="solid" color="primary" :aria-label="Locale.addTorrent" :title="Locale.addTorrent">
              <ion-icon slot="start" :icon="add"></ion-icon>
              {{ Locale.commands?.add || "Add" }}
            </ion-button>
            <ion-button class="search-toggle" @click="toggleSearch()" fill="clear" :aria-label="Locale.search" :title="Locale.search+' (/)'">
              <ion-icon slot="icon-only" :icon="searchOutline"></ion-icon>
            </ion-button>
            <ion-button class="sort-toggle" @click="openOrderPopover($event)" fill="clear" :aria-label="Locale.sort" :title="Locale.sort">
              <ion-icon slot="icon-only" :icon="swapVerticalOutline"></ion-icon>
            </ion-button>
            <ion-button class="theme-toggle" @click="toggleTheme()" fill="clear"
              :aria-label="privateState.isDark ? Locale.lightMode : Locale.darkMode"
              :title="privateState.isDark ? Locale.lightMode : Locale.darkMode">
              <ion-icon slot="icon-only" :icon="privateState.isDark ? sunnyOutline : moonOutline"></ion-icon>
            </ion-button>
            <ion-button class="settings-toggle" @click="Emitter.emit('settings')" fill="clear" :aria-label="Locale.settings" :title="Locale.settings">
              <ion-icon slot="icon-only" :icon="settingsOutline"></ion-icon>
            </ion-button>
            <ion-button class="about-toggle" @click="Emitter.emit('about')" fill="clear"
              :aria-label="updates.available ? Locale.about.about + ' · ' + updateLabel : Locale.about.about"
              :title="updates.available ? updateLabel : Locale.about.about">
              <span slot="icon-only" class="about-icon" aria-hidden="true">
                <ion-icon :icon="informationCircleOutline"></ion-icon>
                <span v-if="updates.available" class="update-dot"></span>
              </span>
            </ion-button>
          </ion-buttons>
        </template>
        <template v-if="privateState.viewSearch">
          <ion-searchbar id="search" show-cancel-button="always" v-model="privateState.search" @ionCancel="toggleSearch()" :placeholder="Locale.search" :cancel-button-text="Locale.actions.cancel"></ion-searchbar>
        </template>
      </ion-toolbar>
      <!-- Phones: the filters one tap away, as chips under the header -->
      <!-- The list shown isn't current: the NAS can't be reached (or not yet) -->
      <ion-toolbar v-if="connectionStatus.connected && connectionStatus.offlineSince" class="offline-bar" role="status">
        <div class="offline-text">
          <span class="dot" :class="{ busy: connectionStatus.loading }" aria-hidden="true"></span>
          {{ connectionStatus.loading && !connectionStatus.error ? ((Locale as any).updatingList || 'Updating\u2026') : Locale.formatString((Locale as any).offlineList || "Can't reach the NAS \u00b7 list from {0}", offlineWhen) }}
        </div>
        <ion-buttons slot="end" v-if="connectionStatus.error">
          <ion-button size="small" @click="retry()">{{ (Locale as any).retry || 'Retry' }}</ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar v-if="connectionStatus.connected && filterChips && filterChips.length" class="filter-chips-bar">
        <div class="filter-chips" role="group" :aria-label="Locale.filters.filters">
          <button v-for="c in filterChips" :key="c.index" type="button" class="filter-chip"
            :class="{ on: c.selected, alert: c.alert }" :aria-pressed="c.selected ? 'true' : 'false'"
            @click="Emitter.emit('select-filter', c.index + 1)">
            <span class="text-transform">{{ c.label }}</span><span v-if="c.count" class="n">{{ c.count }}</span>
          </button>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-popover
      class="add-popover"
      :is-open="privateState.addMenu.open"
      :event="privateState.addMenu.event"
      :dismiss-on-select="true"
      side="bottom"
      alignment="end"
      @didDismiss="privateState.addMenu.open=false">
      <ion-list lines="none">
        <ion-item button :detail="false" @click="inputFile()">
          <ion-icon slot="start" :ios="documentOutline" :md="documentOutline"></ion-icon>
          <ion-label>{{ Locale.torrentFile }}</ion-label>
        </ion-item>
        <ion-item button :detail="false" @click="inputMagnet()">
          <ion-icon slot="start" :ios="magnetOutline" :md="magnetOutline"></ion-icon>
          <ion-label>{{ Locale.magnetLink }}</ion-label>
        </ion-item>
        <ion-item button :detail="false" @click="inputURL()">
          <ion-icon slot="start" :ios="linkOutline" :md="linkOutline"></ion-icon>
          <ion-label>URL</ion-label>
        </ion-item>
        <ion-item v-if="canPaste" button :detail="false" @click="pasteAdd()">
          <ion-icon slot="start" :icon="clipboardOutline"></ion-icon>
          <ion-label>{{ (Locale as any).pasteAdd || 'Paste from clipboard' }}</ion-label>
        </ion-item>
        <ion-item v-if="vpnHas('search')" button :detail="false" @click="Emitter.emit('open-tool', 'search')">
          <ion-icon slot="start" :icon="searchOutline"></ion-icon>
          <ion-label>{{ (Locale as any).indexerSearch?.menu || 'Search' }}</ion-label>
        </ion-item>
        <ion-item v-if="vpnHas('create-torrent')" button :detail="false" @click="Emitter.emit('open-tool', 'create')">
          <ion-icon slot="start" :icon="cubeOutline"></ion-icon>
          <ion-label>{{ (Locale as any).create?.menu || 'Create a torrent' }}</ion-label>
        </ion-item>
      </ion-list>
    </ion-popover>

    <ConnectionStatus
      v-if="!connectionStatus.connected"
      v-on:retry="retry()">
    </ConnectionStatus>

    <VirtualScroll v-else ref="list" id="torrentList" :listbox="(Locale as any).torrentList || 'Torrents'" :fullscreen="true" :items="torrentOrderedList" :item-size="itemSize" key-field="id" @pull="pullRefresh">
      <template v-slot:start>
      </template>

      <template v-slot:default="{item}">
        <Torrent 
          :attr-id="item.id"
          :torrent="item"
          :highlight="privateState.search"
          v-on:switch="switchTorrentState"
          @click="torrentClick(item,$event)"
          @contextmenu="longPress($event,item.id)" 
          v-longpress="longPressFallback"
          role="listitem"
          :aria-label="privateState.selection.includes(item.id) ? item.name + ' (' + LocaleController.getForm('selected','one') + ')' : item.name"
          :class="{ 
            selected: privateState.selection.includes(item.id),
            focused: privateState.cursor===item.id,
            'just-finished': privateState.finished.includes(item.id),
            removed: privateState.removed.includes(item.id)
          }">
        </Torrent>
      </template>

      <!-- Shown when the list is empty -->
      <template v-slot:empty>
        <div class="empty-state">
          <div class="empty-icon">
            <img v-if="privateState.search=='' && torrentList.length==0" :src="logoSrc" alt="">
            <ion-icon v-else :ios="searchOutline" :md="searchOutline"></ion-icon>
          </div>
          <template v-if="privateState.search!=''">
            <h2>{{ Locale.noResult }}</h2>
            <p>{{ Locale.formatString(Locale.noMatchFor, privateState.search) }}</p>
          </template>
          <template v-else-if="torrentList.length==0">
            <h2>{{ Locale.noTorrentsYet }}</h2>
            <p>{{ Locale.emptyHint }}</p>
            <ion-button @click="openAddMenu($event)">
              <ion-icon slot="start" :icon="add"></ion-icon>
              {{ Locale.addTorrent }}
            </ion-button>
          </template>
          <template v-else>
            <h2>{{ Locale.nothingHere }}</h2>
            <p>{{ Locale.formatString(Locale.nothingInFilter, filterLabel) }}</p>
          </template>
        </div>
      </template>

      <template v-slot:fab>
        <ion-fab vertical="bottom" horizontal="end" slot="fixed">
          <ion-fab-button :aria-label="Locale.addTorrent" :title="Locale.addTorrent">
            <ion-icon :icon="add"></ion-icon>
          </ion-fab-button>
          <ion-fab-list side="top">
            <ion-fab-button color="light" :data-desc="Locale.torrentFile" :aria-label="Locale.torrentFile" @click="inputFile()">
              <ion-icon :ios="documentOutline" :md="documentOutline"></ion-icon>
            </ion-fab-button>
            <ion-fab-button color="light" :data-desc="Locale.magnet" :aria-label="Locale.magnet" @click="inputMagnet()">
              <ion-icon :ios="magnetOutline" :md="magnetOutline"></ion-icon>
            </ion-fab-button>
            <ion-fab-button color="light" data-desc="URL" aria-label="URL" @click="inputURL()">
              <ion-icon :ios="linkOutline" :md="linkOutline"></ion-icon>
            </ion-fab-button>
            <ion-fab-button v-if="canPaste" color="light" :data-desc="(Locale as any).pasteAdd || 'Paste from clipboard'" :aria-label="(Locale as any).pasteAdd || 'Paste from clipboard'" @click="pasteAdd()">
              <ion-icon :icon="clipboardOutline"></ion-icon>
            </ion-fab-button>
            <ion-fab-button v-if="vpnHas('search')" color="light" :data-desc="(Locale as any).indexerSearch?.menu || 'Search'" :aria-label="(Locale as any).indexerSearch?.menu || 'Search'" @click="Emitter.emit('open-tool', 'search')">
              <ion-icon :icon="searchOutline"></ion-icon>
            </ion-fab-button>
            <ion-fab-button v-if="vpnHas('create-torrent')" color="light" :data-desc="(Locale as any).create?.menu || 'Create a torrent'" :aria-label="(Locale as any).create?.menu || 'Create a torrent'" @click="Emitter.emit('open-tool', 'create')">
              <ion-icon :icon="cubeOutline"></ion-icon>
            </ion-fab-button>
          </ion-fab-list>
        </ion-fab>
      </template>
    </VirtualScroll>

    <!-- Type to jump: what's being typed, for a moment -->
    <div v-if="privateState.typed" class="typeahead" role="status" aria-live="polite">{{ privateState.typed }}</div>

    <ion-footer v-if="connectionStatus.connected" :translucent="true">
      <ion-toolbar v-if="privateState.selection.length>0" id="footer" color="primary">
        <ion-buttons slot="start">
          <ion-button fill="clear" @click="cancelSelection()" :aria-label="Locale.actions.cancel" :title="Locale.actions.cancel">
            <ion-icon slot="icon-only" :icon="closeOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
        <div class="text">
          {{ privateState.selection.length }}
          {{ LocaleController.getPlural("selected",privateState.selection.length) }}
        </div>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="torrentAction('start',privateState.selection)" :aria-label="Locale.actions.start" :title="Locale.actions.start+' (Space)'">
            <ion-icon slot="icon-only" :icon="playOutline"></ion-icon>
          </ion-button>
          <ion-button fill="clear" @click="torrentAction('stop',privateState.selection)" :aria-label="Locale.actions.stop" :title="Locale.actions.stop+' (Space)'">
            <ion-icon slot="icon-only" :icon="pauseOutline"></ion-icon>
          </ion-button>
          <ion-button fill="clear" @click="removeTorrents(privateState.selection)" :aria-label="Locale.actions.remove" :title="Locale.actions.remove+' (Delete)'">
            <ion-icon slot="icon-only" :icon="trashOutline"></ion-icon>
          </ion-button>
          <ion-button fill="clear" @click="torrentActions(privateState.selection[0])" :aria-label="Locale.actions.more" :title="Locale.actions.more">
            <ion-icon slot="icon-only" :icon="ellipsisVerticalOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>

      <ion-toolbar v-else id="footer">
        <ion-buttons slot="start">
          <ion-button fill="clear" @click="serverConfiguration()" :aria-label="Locale.serverConfig" :title="Locale.serverConfig">
            <ion-icon slot="icon-only" :icon="constructOutline"></ion-icon>
          </ion-button>
          <ion-button fill="clear" id="alt-speed" :class="{ active: altSpeedEnabled() }" @click="switchAltSpeed()" :aria-label="Locale.altSpeed" :title="Locale.altSpeed" :aria-pressed="altSpeedEnabled()">
            <ion-icon 
              slot="icon-only"
              :color="altSpeedEnabled() ? 'primary' : undefined"
              :icon="altSpeedEnabled() ? speedometer : speedometerOutline">
            </ion-icon>
          </ion-button>
          <ion-button fill="clear" @click="serverInformations()" :aria-label="Locale.serverInformation" :title="Locale.serverInformation">
            <ion-icon slot="icon-only" :icon="serverOutline"></ion-icon>
          </ion-button>
          <ion-button v-if="vpnState()!='none'" fill="clear" id="vpn-status" :class="'vpn-'+vpnState()"
            @click="openVpnPopover" :aria-label="vpnTitle" :title="vpnTitle">
            <ion-icon slot="icon-only"
              :icon="vpnState()=='on' ? shieldCheckmarkOutline : (vpnState()=='off' || vpnState()=='disconnecting') ? shieldOutline : shieldHalfOutline"
              :color="vpnState()=='on' ? 'success' : vpnState()=='off' ? undefined : ['connecting','switching','disconnecting'].includes(vpnState()) ? 'warning' : 'danger'"></ion-icon>
          </ion-button>
        </ion-buttons>
        <ion-buttons slot="end">
          <svg v-if="speedSpark" class="speed-spark" width="64" height="24" viewBox="0 0 64 24" role="img"
            :aria-label="Locale.speedHistory" @click="openStatsPopover" :title="Locale.speedHistory">
            <title>{{ Locale.speedHistory }}</title>
            <path :d="speedSpark.downArea" class="spark-down-area"></path>
            <path :d="speedSpark.up" class="spark-up"></path>
            <path :d="speedSpark.down" class="spark-down"></path>
          </svg>
          <div class="speeds" role="button" tabindex="0" :title="unitToggleTitle"
            @click="toggleSpeedUnit()" @keydown.enter.prevent="toggleSpeedUnit()" @keydown.space.prevent="toggleSpeedUnit()">
            <span class="speed down">
              <ion-icon :icon="arrowDownOutline"></ion-icon> {{ Utils.formatBytes(downloadSpeed(),1,true) }}
            </span>
            <span class="speed up">
              <ion-icon :icon="arrowUpOutline"></ion-icon> {{ Utils.formatBytes(uploadSpeed(),1,true) }}
            </span>
          </div>
          <ion-button fill="clear" @click="openStatsPopover" :aria-label="Locale.statistics" :title="Locale.statistics">
            <ion-icon slot="icon-only" :icon="analyticsOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-footer>

    <CommandBar
      v-if="privateState.palette"
      :commands="paletteCommands"
      :torrents="paletteTorrents"
      @close="privateState.palette=false">
    </CommandBar>

  </ion-page>
</template>

<script lang="ts">
import { defineComponent, inject } from 'vue';
import { 
  isPlatform,
  modalController,
  loadingController,
  popoverController,
  actionSheetController,
  alertController,
  toastController,
  IonButtons, 
  IonHeader, 
  IonMenuButton, 
  IonPage,
  IonTitle, 
  IonToolbar,
  IonIcon,
  IonButton,
  IonSearchbar,
  IonFooter,
  IonFab, 
  IonFabButton, 
  IonFabList,
  IonPopover,
  IonList,
  IonItem,
  IonLabel
} from '@ionic/vue';
import {
  searchOutline,
  searchSharp,
  filterOutline,
  filterSharp,
  swapVerticalOutline,
  swapVerticalSharp,
  sunnyOutline,
  moonOutline,
  add,
  documentOutline,
  documentSharp,
  magnetOutline,
  clipboardOutline,
  magnetSharp,
  closeOutline,
  closeSharp,
  ellipsisVerticalOutline,
  ellipsisVerticalSharp,
  speedometer,
  speedometerOutline,
  speedometerSharp,
  informationCircleOutline,
  informationCircleSharp,
  arrowDownOutline,
  arrowUpOutline,
  constructOutline,
  constructSharp,
  linkOutline,
  linkSharp,
  analyticsOutline,
  analyticsSharp,
  playOutline,
  playSharp,
  pauseOutline,
  pauseSharp,
  trashOutline,
  trashSharp,
  checkmarkDoneOutline,
  settingsOutline,
  serverOutline,
  serverSharp,
  fileTrayFullOutline,
  cubeOutline,
  archiveOutline,
  documentTextOutline,
  contrastOutline,
  funnelOutline,
  swapVerticalOutline as sortIcon,
  cloudDownloadOutline,
  pulseOutline,
  logoRss,
  colorWandOutline,
  barChartOutline,
  phonePortraitOutline,
} from 'ionicons/icons';
import CommandBar, { Command } from './components/CommandBar.vue';
import ConnectionStatus from './components/ConnectionStatus.vue';
import TorrentDetails from './TorrentDetails.vue'
import LocationAlert from './components/LocationAlert.vue';
import ServerConfig from './ServerConfig.vue'
import VirtualScroll from './components/VirtualScroll.vue'
import Torrent from './components/Torrent.vue'
import OrderPopover from './components/OrderPopover.vue'
import StatsPopover from './components/StatsPopover.vue'
import VpnPopover from './components/VpnPopover.vue'
import { Vpn, vpnState, vpnWanted, vpnHas, startVpnPolling, setVpnEnabled, vpnRequest } from '../services/Vpn'
import { shieldCheckmarkOutline, shieldOutline, shieldHalfOutline } from 'ionicons/icons'
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from "../services/UserSettings";
import { FileHandler } from "../services/FileHandler";
import { LocaleController } from "../services/LocaleController";
import { Shortcuts, latinKey } from '../services/Shortcuts';
import { Locale } from "../services/Locale";
import { Utils, themeState, logoFor, fold, nameCollator } from '../services/Utils';
import { Emitter } from "../services/Emitter";
import { Updates } from "../services/Updates";
import { iosEnterAnimation } from '@ionic/core/dist/collection/components/modal/animations/ios.enter';
import { iosLeaveAnimation } from '@ionic/core/dist/collection/components/modal/animations/ios.leave';
import { mdEnterAnimation } from '@ionic/core/dist/collection/components/modal/animations/md.enter';
import { mdLeaveAnimation } from '@ionic/core/dist/collection/components/modal/animations/md.leave';

import { _ } from '../services/lodash';

// Type to jump (see onListKey)
let typeBuf = "", typeAt = 0, typeEndedAt = 0;
let typeTimer: ReturnType<typeof setTimeout> | undefined;

/** Folded names, kept between searches (a name is folded once, not per keystroke). */
const foldMemo = new Map<string, string>();
function foldCached(s: string): string {
  let f = foldMemo.get(s);
  if (f === undefined) {
    if (foldMemo.size > 20000) foldMemo.clear();
    f = fold(s);
    foldMemo.set(s, f);
  }
  return f;
}

/** When the screen was last touched: a long press then opens the menu. */
let lastTouch = 0, pressed = false, pressedAt = 0;
if (typeof window !== 'undefined') window.addEventListener('touchstart', () => { lastTouch = Date.now(); pressed = false; }, { passive: true, capture: true });

/** A removal waiting out its Undo time. */
let pendingRemoval: { send: () => void, toast: any } | null = null;

export default defineComponent({
  name: 'list',
  data() {
    return {
      torrentList:[] as Array<any>,
      filter:0,
      filterLabel:"",
      filterIds:[] as number[],
      filterChips:[] as any,
      connectionStatus: {} as Record<string,any>,
      sharedState: UserSettings.state,
      themeObserver: null as MutationObserver|null,
      privateState: {
        addMenu: { open: false, event: null as Event|null },
        isDark: false,
        viewSearch:false,
        search:"",
        viewPopover:false,
        needFallback:false,
        selection: [] as number[],
        removed: [] as number[],
        altSpeedEnabled:false,
        // Keyboard: the row the arrow keys are on, and where a Shift range starts
        cursor: null as number|null,
        typed: "", // what's being typed to jump to a torrent
        anchor: null as number|null,
        palette: false,
        // Torrents that finished in the last moments (row pulses once)
        finished: [] as number[],
        lastDone: {} as Record<number, boolean>
      }
    }
  },
  components: {
    CommandBar,
    ConnectionStatus,
    VirtualScroll,
    Torrent,
    IonButtons,
    IonHeader,
    IonMenuButton,
    IonPage,
    IonTitle,
    IonToolbar,
    IonIcon,
    IonButton,
    IonSearchbar,
    IonFooter,
    IonFab, 
    IonFabButton,
    IonFabList,
    IonPopover,
    IonList,
    IonItem,
    IonLabel
  },
  computed: {
    // The logo for the app's theme (its own setting, not only the system's).
    logoSrc(): string { return logoFor(themeState.dark); },
    // When the list shown was current: a time today, a date before.
    offlineWhen(): string {
      const t = Number((this.connectionStatus as any)?.offlineSince) || 0;
      if (!t) return '';
      const d = new Date(t);
      return d.toDateString() === new Date().toDateString()
        ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    },
    updateLabel(): string { return Locale.formatString(Locale.updateAvailable, this.updates.latest) as string; },
    torrentSelectedList: function(): Array<any> {
      let list = this.torrentList;
      const filter = this.filter;
      const removed = this.privateState.removed;
      // The selection only matters for the "Selected" filter: read only
      // then, so ticking a torrent doesn't re-filter thousands of rows.
      const selection = filter==9 ? this.privateState.selection : [];

      // Sets: id lookups stay fast with thousands of torrents
      if(this.filterIds.length>0){
        const only = new Set(this.filterIds);
        list = _.filter(list, (o) => only.has(o.id));
      }

      // Filter list by selected filter
      const removedSet = new Set(removed);
      const selectedSet = new Set(selection);
      list = (list as any[]).filter(function(o) {
        if(removedSet.has(o.id)) return false; // Don't list removed torrents
        return filter==9 ? selectedSet.has(o.id) : Utils.getTorrentFilters(o).includes(filter)
      });

      // Filter list by search value: every word, in any order, accents and
      // case aside
      const words = fold(this.privateState.search).split(/\s+/).filter(Boolean);
      if(words.length>0){
        const byName = UserSettings.state.searchByName, byDir = UserSettings.state.searchByDirectory;
        list = list.filter(function(o: any) {
          const hay = (byName ? foldCached(o.name) : "") + " " + (byDir ? foldCached(o.downloadDir) : "");
          return words.every((w) => hay.includes(w));
        });
      }

      return list
    },
    torrentOrderedList: function (): Array<any> {
      const orders = [this.sharedState.reverse ? 'desc' : 'asc'] as Array<any>;
      if(this.sharedState.orderBy=="name"){
        const sign = this.sharedState.reverse ? -1 : 1;
        return [...this.torrentSelectedList].sort((a: any, b: any) => sign * nameCollator.compare(String(a.name), String(b.name)));
      }
      else {
        return _.orderBy(this.torrentSelectedList, [this.sharedState.orderBy], orders);
      }
    },
    uploadSpeed: function (): any {
      return () => TransmissionRPC.sessionStats ? TransmissionRPC.sessionStats.uploadSpeed : 0;
    },
    downloadSpeed: function (): any {
      return () => TransmissionRPC.sessionStats ? TransmissionRPC.sessionStats.downloadSpeed: 0;
    },
    // Changes whenever a torrent becomes complete (or stops being)
    doneSignature(): string {
      return (this.torrentList as Array<any>).map((t) => t.id + (t.percentDone>=1 ? "+" : "-")).join(",");
    },
    // Everything the command bar (Ctrl+K) can do
    unitToggleTitle(): string {
      const bits = UserSettings.state.useBits;
      return Locale.downloadSpeed + " / " + Locale.uploadSpeed + " · " + (bits ? Locale.showInBytes : Locale.showInBits);
    },
    vpnTitle(): string {
      const v = (Locale as any).vpn || {};
      const st = vpnState();
      const label = ({ on: v.protected, connecting: v.connecting, switching: v.switching, disconnecting: v.disconnecting, blocked: v.blocked, off: v.off, stale: v.helperDown } as Record<string,string>)[st] || "";
      return (v.title || "NordVPN") + ": " + label + (st=="on" && Vpn.status?.server_city ? " · " + Vpn.status.server_city : "");
    },
    paletteCommands(): Array<Command> {
      const L = Locale as any;
      const C = L.commands || {};
      const visible = (this.torrentOrderedList as Array<any>).map((t) => t.id);
      const actions = C.section || "Actions";
      const go = C.goTo || "Go to";
      const sortBy = Locale.sort;
      const addS = C.add || "Add";
      const cmds: Array<Command> = [
        { section: addS, label: L.torrentFile, icon: documentOutline, keys: ["Alt","T"], terms: "add open file", run: () => this.inputFile() },
        { section: addS, label: L.magnetLink, icon: magnetOutline, keys: ["Alt","M"], terms: "add paste", run: () => this.inputMagnet() },
        { section: addS, label: "URL", icon: linkOutline, keys: ["Alt","U"], terms: "add link", run: () => this.inputURL() },
        { section: actions, label: C.startAll || "Start all", hint: String(visible.length), icon: playOutline, terms: "resume", run: () => this.torrentAction("start", visible) },
        { section: actions, label: C.stopAll || "Stop all", hint: String(visible.length), icon: pauseOutline, terms: "pause", run: () => this.torrentAction("stop", visible) },
        { section: actions, label: Locale.actions.selectAll, icon: checkmarkDoneOutline, keys: ["Ctrl","A"], run: () => this.selectAll() },
        { section: actions, label: L.altSpeed, icon: speedometerOutline, terms: "turtle limit", hint: this.altSpeedEnabled() ? (C.on || "On") : (C.off || "Off"), run: () => this.switchAltSpeed() },
        ...(vpnState()!='none' && Vpn.controllable ? [
          ...(!Vpn.pending ? [{ section: actions, label: L.vpn?.useVpn || "VPN", icon: shieldOutline, terms: "nordvpn vpn tunnel", hint: vpnWanted() ? (C.on || "On") : (C.off || "Off"), run: () => setVpnEnabled(!vpnWanted()).catch((e: any) => Utils.responseToast(e?.message || String(e))) }] : []),
        ] as Array<Command> : []),
        { section: actions, label: UserSettings.state.useBits ? L.showInBytes : L.showInBits, icon: speedometerOutline, terms: "speed unit bits bytes mbit mbyte mb/s", run: () => this.toggleSpeedUnit() },
        { section: actions, label: this.privateState.isDark ? L.lightMode : L.darkMode, icon: contrastOutline, terms: "theme", run: () => this.toggleTheme() },
        { section: go, label: L.serverConfig, icon: constructOutline, keys: ["Alt","C"], terms: "settings", run: () => this.serverConfiguration() },
        { section: go, label: L.serverInformation, icon: serverOutline, keys: ["Alt","I"], run: () => this.serverInformations() },
        { section: go, label: L.settings, icon: settingsOutline, keys: ["Alt","S"], terms: "preferences", run: () => Emitter.emit("settings") },
        { section: go, label: L.trackerHealth, icon: pulseOutline, terms: "dead failing trackers", run: () => Emitter.emit("tracker-health") },
        ...(vpnHas('rss') ? [{ section: go, label: L.rss?.menu || "RSS feeds", icon: logoRss, terms: "rss feed automatic subscribe", run: () => Emitter.emit("rss-feeds") }] : []),
        ...(vpnHas('search') ? [{ section: addS, label: L.indexerSearch?.menu || "Search", icon: searchOutline, keys: ["Alt","F"], terms: "find prowlarr jackett indexer", run: () => Emitter.emit("open-tool", "search") }] : []),
        ...(vpnHas('automation') ? [{ section: go, label: L.auto?.menu || "Sorting & cleanup", icon: colorWandOutline, terms: "jellyfin sort move cleanup remove ratio automation", run: () => Emitter.emit("open-tool", "auto") }] : []),
        ...(vpnHas('usage') ? [{ section: go, label: L.usage?.menu || "Usage", icon: barChartOutline, terms: "statistics data traffic history chart", run: () => Emitter.emit("open-tool", "usage") }] : []),
        ...(vpnHas('shortcuts') ? [{ section: go, label: L.shortcuts?.menu || "Shortcuts & widget", icon: phonePortraitOutline, terms: "siri shortcut widget", run: () => Emitter.emit("open-tool", "shortcuts") }] : []),
        ...(vpnHas('orphans') ? [{ section: go, label: L.leftovers?.menu || "Leftover files", icon: fileTrayFullOutline, terms: "orphan unused files cleanup disk", run: () => Emitter.emit("open-tool", "files") }] : []),
        ...(vpnHas('create-torrent') ? [{ section: go, label: L.create?.menu || "Create a torrent", icon: cubeOutline, terms: "new make torrent seed", run: () => Emitter.emit("open-tool", "create") }] : []),
        ...(vpnHas('backup') ? [{ section: go, label: L.backups?.menu || "Backups", icon: archiveOutline, terms: "backup restore export settings", run: () => Emitter.emit("open-tool", "backups") }] : []),
        ...(vpnHas('logs') ? [{ section: go, label: L.logs?.menu || "Logs", icon: documentTextOutline, terms: "log debug errors", run: () => Emitter.emit("open-tool", "logs") }] : []),
        { section: go, label: L.about.about, icon: informationCircleOutline, keys: ["Alt","A"], run: () => Emitter.emit("about") },
      ];
      const filters = ["all","active","downloading","seeding","completed","stopped"];
      filters.forEach((f, i) => {
        cmds.push({ section: L.filter || "Filter", label: L.filters[f], icon: funnelOutline, keys: ["Alt", String(i+1)], run: () => Emitter.emit("select-filter", String(i+1)) });
      });
      const sorts: Array<[string,string]> = [["name",L.name],["addedDate",L.addedDate],["sizeWhenDone",L.size],["percentDone",L.progress],["status",L.status],["rateDownload",L.downloadSpeed],["rateUpload",L.uploadSpeed],["uploadRatio",L.ratio],["activityDate",L.lastActivity],["queuePosition",L.queuePosition]];
      sorts.forEach(([value, label]) => {
        cmds.push({ section: sortBy, label, icon: sortIcon, hint: this.sharedState.orderBy==value ? "✓" : undefined, run: () => {
          if(this.sharedState.orderBy==value) UserSettings.setValue("reverse", !this.sharedState.reverse, true);
          else { UserSettings.setValue("orderBy", value, true); UserSettings.setValue("reverse", false, true); }
        }});
      });
      return cmds;
    },
    paletteTorrents(): Array<Command> {
      const section = LocaleController.getPlural("torrent", 2);
      return (this.torrentList as Array<any>)
        .filter((t) => !this.privateState.removed.includes(t.id)) // removed: a handful at most
        .map((t) => ({
          section,
          label: t.name,
          icon: cloudDownloadOutline,
          hint: Math.floor(t.percentDone*100)+"%",
          run: () => { this.privateState.cursor = t.id; this.openDetails(t); }
        }));
    },
    // Last five minutes of speed (one sample every 10 s) as a tiny graph
    speedSpark(): {down: string, up: string, downArea: string}|null {
      // read torrentList so this re-renders on every refresh
      void this.torrentList.length;
      const h = (TransmissionRPC.statsHistory || []).filter((x) => x[0]!==null);
      if(h.length < 2) return null;
      const W = 64, H = 24, pad = 2, n = h.length;
      const max = Math.max(1, ...h.map((x) => Math.max(x[0] as number, x[1] as number)));
      const pt = (v: number, i: number) => `${(i*(W)/(n-1)).toFixed(1)},${(H - pad - (v/max)*(H - 2*pad)).toFixed(1)}`;
      const line = (k: number) => "M" + h.map((x, i) => pt(x[k] as number, i)).join(" L");
      const down = line(0);
      return { down, up: line(1), downArea: `${down} L${W},${H} L0,${H} Z` };
    },
    itemSize() {
      return UserSettings.state.compactMode ? 46 : 72;
    },
    totalSize: function (): any {
      return this.torrentSelectedList.reduce(function(sum, current) {
        return sum + (current.percentDone * current.sizeWhenDone);
      }, 0);
    }
  },
  watch: {
    // A removed torrent is hidden until the server stops listing it; after
    // that its number is forgotten, so a new torrent given the same number
    // (Transmission restarted, another server) is never hidden by mistake.
    torrentList(list: Array<any>) {
      if(this.privateState.removed.length==0) return;
      const ids = new Set(list.map((t) => t.id));
      const still = this.privateState.removed.filter((id) => ids.has(id));
      if(still.length!=this.privateState.removed.length) this.privateState.removed = still;
    },
    doneSignature() {
      const seen = Object.keys(this.privateState.lastDone).length > 0;
      for(const t of this.torrentList as Array<any>){
        const done = t.percentDone >= 1;
        // Only when we saw it unfinished before: never on first load
        if(seen && done && this.privateState.lastDone[t.id]===false && !this.privateState.finished.includes(t.id)){
          this.privateState.finished.push(t.id);
          setTimeout(() => {
            this.privateState.finished = this.privateState.finished.filter((id) => id!==t.id);
          }, 1800);
        }
        this.privateState.lastDone[t.id] = done;
      }
    }
  },
  setup() {
    return { 
      // Bound so webpack doesn't bundle it (served next to index.html)
      Locale,
      LocaleController,
      Utils,
      searchOutline,
      searchSharp,
      filterOutline,
      filterSharp,
      swapVerticalOutline,
      swapVerticalSharp,
      sunnyOutline,
      moonOutline,
      add,
      documentOutline,
      documentSharp,
      magnetOutline,
      clipboardOutline,
      canPaste: !!(navigator.clipboard && (navigator.clipboard as any).readText),
      magnetSharp,
      closeOutline,
      closeSharp,
      ellipsisVerticalOutline,
      ellipsisVerticalSharp,
      speedometer,
      speedometerOutline,
      speedometerSharp,
      informationCircleOutline,
      informationCircleSharp,
      arrowDownOutline,
      arrowUpOutline,
      constructOutline,
      constructSharp,
      linkOutline,
      linkSharp,
      analyticsOutline,
      analyticsSharp,
      shieldCheckmarkOutline,
      shieldOutline,
      shieldHalfOutline,
      Vpn,
      vpnState,
      playOutline,
      playSharp,
      pauseOutline,
      pauseSharp,
      trashOutline,
      trashSharp,
      settingsOutline,
      serverOutline,
      serverSharp,
      Emitter,
      vpnHas,
      cubeOutline,
      updates: Updates.state,
    }
  },
  async created() {
    this.torrentList = inject('torrentList') as any;
    this.filter = inject('filter') as number;
    this.filterLabel = inject('filterLabel') as string;
    this.filterIds = inject('filterIds') as Array<number>;
    this.filterChips = inject('filterChips') as any;
    this.connectionStatus = inject('connectionStatus') as Record<string,any>;
  },
  unmounted() {
    this.themeObserver?.disconnect();
    document.removeEventListener("keydown", this.onListKey);
    clearTimeout(typeTimer); typeBuf = "";
  },
  mounted() {
    // Keep the sun/moon icon in sync with the theme, however it changes
    // (this button, Settings, or the system following "default")
    const syncTheme = () => { this.privateState.isDark = document.body.classList.contains('dark') };
    syncTheme();
    this.themeObserver = new MutationObserver(syncTheme);
    this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    document.addEventListener("keydown", this.onListKey);
    startVpnPolling();
    Emitter.on('command-bar', () => { if(!this.overlayOpen()) this.privateState.palette = true });
    Emitter.on('switch', (id: any) => this.switchTorrentState(id) )
    // (Esc while a name is being typed only drops what was typed)
    Emitter.on('clear-selection', () => { if(typeBuf!=="" && Date.now()-typeAt<1000) return; this.cancelSelection(); })
    Emitter.on('server-changed', this.forgetRows)
    // Leaving the page: a removal still waiting for Undo is carried out.
    window.addEventListener('pagehide', this.flushRemoval);
    document.addEventListener('visibilitychange', () => { if(document.hidden) this.flushRemoval(); });
    Emitter.on('torrent-position', (data: any) => this.changeTorrentPosition(data.id,data.up));
    Emitter.on('add-torrent', this.inputFile);
    Emitter.on('add-magnet', this.inputMagnet);
    Emitter.on('all-action', (a: any) => this.torrentAction(String(a), this.torrentOrderedList.map((t: any) => t.id)));
    Emitter.on('add-url', this.inputURL);
    Emitter.on('select-all', this.selectAll);
    Emitter.on('toggle-search', this.toggleSearch);
    Emitter.on('info-server', this.serverInformations);
    Emitter.on('config-server', this.serverConfiguration);
    
  },
  methods: {
    toggleSearch() {
      this.privateState.viewSearch = !this.privateState.viewSearch;
      if(this.privateState.viewSearch){
        setTimeout(() => {
          const search = document.querySelector("#search") as Record<string,any>;
          search?.setFocus();
        },100);
      }
      else {
        this.privateState.search="";
      }
    },
    retry() {
      Emitter.emit("refresh",true);
    },
    async openOrderPopover(ev: Event) {
      Emitter.emit("swipe-enabled",false);
      const popover = await popoverController
        .create({
          component: OrderPopover,
          event: ev,
          side: "bottom",
          alignment: "end",
          cssClass: 'sort-popover',
          showBackdrop: isPlatform("ios")
        })
      popover.onDidDismiss().then(() => Emitter.emit("swipe-enabled",true));
      return popover.present();
    },
    toggleSpeedUnit() {
      UserSettings.setValue("useBits", !UserSettings.state.useBits, true);
    },
    async openVpnPopover(ev: Event) {
      Emitter.emit("swipe-enabled",false);
      const popover = await popoverController
        .create({
          component: VpnPopover,
          event: ev,
          side: "top",
          alignment: "start",
          cssClass: 'vpn-popover',
          showBackdrop: isPlatform("ios")
        })
      popover.onDidDismiss().then(() => Emitter.emit("swipe-enabled",true));
      return popover.present();
    },
    async openStatsPopover(ev: Event) {
      Emitter.emit("swipe-enabled",false);
      const popover = await popoverController
        .create({
          component: StatsPopover,
          event: ev,
          side: "top",
          alignment: "end",
          cssClass: 'stats-popover',
          showBackdrop: isPlatform("ios")
        })
      popover.onDidDismiss().then(() => Emitter.emit("swipe-enabled",true));
      return popover.present();
    },
    async torrentClick(torrent: Record<string, any>, event?: MouseEvent) {
      // The tap that ends a long press isn't a second tap.
      if(pressed){ pressed = false; if(Date.now() - pressedAt < 1000) return; }
      const shift = event?.shiftKey || Shortcuts.isPressed("Shift");
      const toggle = event?.ctrlKey || event?.metaKey;
      if(shift && (this.privateState.anchor!==null || this.privateState.cursor!==null)) {
        // Shift-click: select everything between the last clicked row and this one
        this.selectRange(this.privateState.anchor ?? this.privateState.cursor as number, torrent.id);
        this.privateState.cursor = torrent.id;
      }
      else if(toggle || shift || this.privateState.selection.length>0) {
        this.selectTorrent(torrent.id);
        this.privateState.cursor = torrent.id;
        this.privateState.anchor = torrent.id;
      }
      else {
        this.privateState.cursor = torrent.id;
        this.privateState.anchor = torrent.id;
        this.openDetails(torrent);
      }
    },
    selectRange(fromId: number, toId: number) {
      const ids = this.torrentOrderedList.map((t: any) => t.id);
      let a = ids.indexOf(fromId), b = ids.indexOf(toId);
      if(a<0) a = b;
      const [lo, hi] = a<b ? [a, b] : [b, a];
      for(const id of ids.slice(lo, hi+1)){
        this.selectTorrent(id, false);
      }
    },
    // Keyboard control of the list. Ignored while typing or while a dialog,
    // menu or alert is open, so it never fights other screens.
    onListKey(e: KeyboardEvent) {
      if((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase()=="k"){
        if(!this.overlayOpen()){
          e.preventDefault();
          this.privateState.palette = !this.privateState.palette;
        }
        return;
      }
      if(this.privateState.palette || this.overlayOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if(t && (t.isContentEditable || ["INPUT","TEXTAREA","SELECT"].includes(t.tagName))) return;
      if(!this.connectionStatus.connected) return;

      const list = this.torrentOrderedList as Array<any>;
      const ids = list.map((x) => x.id);
      const at = this.privateState.cursor!==null ? ids.indexOf(this.privateState.cursor) : -1;
      const move = (to: number) => {
        if(ids.length==0) return;
        to = Math.max(0, Math.min(ids.length-1, to));
        const id = ids[to];
        if(e.shiftKey){
          if(this.privateState.anchor===null) this.privateState.anchor = ids[Math.max(at,0)];
          this.privateState.selection = [];
          this.selectRange(this.privateState.anchor as number, id);
        }
        else {
          this.privateState.anchor = id;
        }
        this.privateState.cursor = id;
        (this.$refs.list as any)?.scrollToIndex(to);
      };
      const targets = () => this.privateState.selection.length>0
        ? [...this.privateState.selection]
        : (at>=0 ? [ids[at]] : []);

      // Type to jump: letters and digits go to the first torrent whose name
      // starts with what was typed (or has it, failing that). J, K and X stay
      // shortcuts unless a name is already being typed; then every key,
      // space included, adds to it.
      const ch = e.key.length===1 && !e.isComposing ? e.key : "";
      const typing = Date.now()-typeAt < 1000 && typeBuf!=="";
      const endTyping = () => { typeBuf = ""; typeEndedAt = Date.now(); this.privateState.typed = ""; clearTimeout(typeTimer); };
      // While a name is being typed, Backspace corrects it and Esc drops it
      // (never Remove or clearing the selection by mistake).
      if(typing && (e.key=="Backspace" || e.key=="Escape")){
        e.preventDefault();
        if(e.key=="Escape" || typeBuf.length<=1){ endTyping(); return; }
        typeBuf = typeBuf.slice(0,-1); typeAt = Date.now();
        this.privateState.typed = typeBuf;
        clearTimeout(typeTimer);
        typeTimer = setTimeout(endTyping, 1000);
        return;
      }
      if(ch && e.repeat && typing){ e.preventDefault(); return; }
      if(ch){
        const shortcut = ["j","k","x","/","?"," "].includes(latinKey(e));
        if(typing || (!shortcut && /[\p{L}\p{N}]/u.test(ch))){
          typeBuf = (typing ? typeBuf : "") + ch;
          typeAt = Date.now();
          this.privateState.typed = typeBuf;
          clearTimeout(typeTimer);
          typeTimer = setTimeout(endTyping, 1000);
          const q = fold(typeBuf);
          let i = list.findIndex((x) => fold(x.name || "").startsWith(q));
          if(i<0) i = list.findIndex((x) => fold(x.name || "").includes(q));
          if(i>=0){
            this.privateState.cursor = list[i].id;
            this.privateState.anchor = list[i].id;
            (this.$refs.list as any)?.scrollToIndex(i);
          }
          e.preventDefault();
          return;
        }
      }

      switch(latinKey(e)){
        case "ArrowDown": case "j": move(at<0 ? 0 : at+1); break;
        case "ArrowUp": case "k": move(at<0 ? 0 : at-1); break;
        case "Home": move(0); break;
        case "End": move(ids.length-1); break;
        case "PageDown": move(at+10); break;
        case "PageUp": move(at-10); break;
        case "/": this.focusSearch(); break;
        case "?": this.showShortcuts(); break;
        case "x":
          if(at>=0){ this.selectTorrent(ids[at]); this.privateState.anchor = ids[at]; }
          break;
        case " ": {
          const ts = this.getTorrentsByIds(targets());
          if(ts.length==0) return;
          // Any stopped → start them all; otherwise stop them all
          this.torrentAction(ts.some((x) => x.status===0) ? "start" : "stop", ts.map((x) => x.id));
          break;
        }
        case "Delete": case "Backspace": {
          // Not a Backspace held down or one too many after typing a name
          if(e.key=="Backspace" && (e.repeat || Date.now()-typeEndedAt<1000)) return;
          const ts = targets();
          if(ts.length==0) return;
          this.removeTorrents(ts);
          break;
        }
        case "Enter":
          if(at>=0 && this.privateState.selection.length==0) this.openDetails(list[at]);
          else return;
          break;
        default: return;
      }
      e.preventDefault();
    },
    overlayOpen(): boolean {
      return !!document.querySelector(
        "ion-modal:not(.overlay-hidden), ion-alert:not(.overlay-hidden), ion-action-sheet:not(.overlay-hidden), ion-popover:not(.overlay-hidden), ion-loading:not(.overlay-hidden)");
    },
    /** "?": the keyboard shortcuts, in one sheet. */
    async showShortcuts() {
      const K = (Locale as any).keys || {};
      const rows: Array<[string, string]> = [
        ["Ctrl K", K.commandBar || "Command bar"], ["/", K.search || "Search"], ["↑ ↓  J K", K.move || "Move through the list"],
        ["Enter", K.open || "Open the torrent"], ["Space", K.startStop || "Start or stop"], ["X", K.select || "Select"],
        ["Shift ↑ ↓", K.extend || "Extend the selection"], ["Ctrl A", K.selectAll || "Select all"], ["Delete", K.remove || "Remove"],
        ["Esc", K.clear || "Clear the selection"], ["Alt T / M / U", K.add || "Add a file / magnet / URL"], ["Alt F", K.find || "Search indexers"],
        ["Alt S", Locale.settings], ["Alt 1–9", K.filter || "Choose a filter"], ["A–Z, 0–9", K.typeToJump || "Type a name to jump to it"], ["?", (Locale as any).shortcutsTitle || "Keyboard shortcuts"],
      ];
      const esc = (x: string) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
      const alert = await alertController.create({
        header: (Locale as any).shortcutsTitle || "Keyboard shortcuts",
        cssClass: "shortcuts-alert",
        message: '<table class="keys">' + rows.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join("") + "</table>",
        buttons: [Locale.ok],
      });
      await alert.present();
    },
    focusSearch() {
      const inline = document.querySelector(".inline-search") as HTMLElement;
      if(inline && inline.offsetParent!==null){
        (inline as any).setFocus();
      }
      else {
        if(!this.privateState.viewSearch) this.toggleSearch();
        setTimeout(() => (document.querySelector("#search") as any)?.setFocus(), 150);
      }
    },
    async openDetails(torrent: Record<string, any>) {
      {
        const modal = await modalController
          .create({
            component: TorrentDetails,
            componentProps: {
              id:torrent.id,
              name:torrent.name
            }
          })
        modal.onDidDismiss()
          .then(() => {
            Emitter.emit("refresh", false);
            Emitter.emit("unmount-torrent-details");
          })
        return modal.present();
      }
    },
    switchTorrentState(torrentId: number){
      const torrent = this.getTorrentsByIds([torrentId])[0];
      if(!torrent) return;
      if(torrent.status===0){
        this.torrentAction("start",[torrent.id])
      }
      else {
        this.torrentAction("stop",[torrent.id])
      }
    },
    altSpeedEnabled(): boolean {
      if(TransmissionRPC.sessionArguments){
        this.privateState.altSpeedEnabled = TransmissionRPC.sessionArguments['alt-speed-enabled'];
      }
      return this.privateState.altSpeedEnabled;
    },
    /** Another server: what was remembered about the old one's rows goes. */
    forgetRows(){
      // A removal still inside its Undo time is dropped, never sent to the
      // server that has just been selected: the torrent stays where it was.
      const p = pendingRemoval; pendingRemoval = null;
      p?.toast.dismiss().catch(() => undefined);
      this.privateState.removed = [];
      this.privateState.lastDone = {};
    },
    switchAltSpeed(){
      TransmissionRPC.setSession({"alt-speed-enabled":!this.altSpeedEnabled()})
        .then((response) => {
          // The turtle itself shows the change: a message only when it failed.
          if (response.result != "success") Utils.responseToast(response.result);
          else this.privateState.altSpeedEnabled=!this.privateState.altSpeedEnabled;
        })
        .catch((e) => Utils.responseToast(e?.message || ''))
    },
    torrentAction(action: string, torrentIds: Array<number>){
      // Start, stop and verify show at once (the row is its own feedback);
      // they're put back, with the reason, if Transmission says no.
      const before = new Map<number, number>();
      for (const torrent of this.getTorrentsByIds(torrentIds)) {
        before.set(torrent.id, torrent.status);
        torrent.status=Utils.actionStatusResult(action,torrent.status,torrent.percentDone);
      }
      const visible = ["start","start-now","stop","verify"].includes(action);
      const undo = () => { for (const t of this.getTorrentsByIds(torrentIds)) if (before.has(t.id)) t.status = before.get(t.id); };
      TransmissionRPC.torrentAction(action,torrentIds)
        .then((response) => {
          if (response.result != "success") undo();
          if (!visible || response.result != "success") Utils.responseToast(response.result);
        })
        .catch((error) => {
          undo();
          Utils.responseToast(error.message);
        })
    },
    getTorrentsByIds(torrentIds: Array<number>): Array<any>{
      const wanted = new Set(torrentIds);
      return _.filter(this.torrentList, function (o) { return wanted.has(o.id) })
    },
    selectTorrent(torrentId: number, remove=true){
      if(!this.privateState.selection.includes(torrentId)){
        this.privateState.selection.push(torrentId);
      }
      else if(remove) {
        this.privateState.selection.splice(this.privateState.selection.indexOf(torrentId),1);
      }
    },
    async selectAll() {
      const isModalOpened = await modalController.getTop();
      if(!isModalOpened){
        // Built once and handed over: one by one was quadratic.
        const have = new Set(this.privateState.selection);
        const all = [...this.privateState.selection];
        for(const torrent of this.torrentOrderedList){
          if(!have.has(torrent.id)) all.push(torrent.id);
        }
        this.privateState.selection = all;
      }
    },
    cancelSelection() {
      this.privateState.selection=[];
      this.privateState.anchor=this.privateState.cursor;
    },
    async removeTorrents(torrentIds: Array<number>){
      const selectedTorrents=this.getTorrentsByIds(torrentIds);
      const name=torrentIds.length==1 ? `"${selectedTorrents[0].name}"` : `${torrentIds.length} ${LocaleController.getForm("torrent","other")}`;

      const alert = await alertController
        .create({
          header: Locale.prompt.confirmation,
          message: Locale.formatString(Locale.prompt.remove,name) as string,
          inputs: [
            {
              name: 'deleteData',
              value: 'deleteData',
              label: Locale.prompt.deleteData,
              type: 'checkbox',
            },
          ],
          buttons: [
            {
              text: Locale.actions.cancel,
              role: 'cancel'
            },
            {
              text: Locale.actions.remove,
              role: 'destructive',
              handler: (data: Array<string>) => {
                if(!data.includes("deleteData")){
                  // The files stay, so this can be taken back: the rows go
                  // at once and the removal itself waits a few seconds.
                  this.removeWithUndo(selectedTorrents.map((t) => t.id), name);
                  return;
                }
                TransmissionRPC.torrentAction("remove",torrentIds,{'delete-local-data':true})
                  .then((response) => {
                    Utils.responseToast(response.result);
                    for (const torrent of selectedTorrents) {
                      this.privateState.removed.push(torrent.id);
                    }
                    this.privateState.selection = this.privateState.selection.filter((x: number) => !torrentIds.includes(x));
                  })
                  .catch((error) => {
                    Utils.responseToast(error.message);
                  })
              },
            },
          ],
        });
      return alert.present();
    },
    /** Removes torrents (never their files) after a few seconds in which Undo takes it back. */
    async removeWithUndo(ids: number[], name: string) {
      this.flushRemoval(); // one at a time: an earlier one still waiting goes now
      this.privateState.removed.push(...ids);
      // (Others selected stay selected)
      this.privateState.selection = this.privateState.selection.filter((x: number) => !ids.includes(x));
      const send = () => {
        TransmissionRPC.torrentAction("remove", ids, {'delete-local-data':false})
          .catch((error) => {
            this.privateState.removed = this.privateState.removed.filter((id) => !ids.includes(id));
            Utils.responseToast(error?.message || "");
          });
      };
      const toast = await toastController.create({
        message: Locale.formatString((Locale as any).removedUndo || "{0} removed", name) as string,
        duration: 5000,
        position: "bottom",
        cssClass: "undo-toast",
        buttons: [{ text: (Locale as any).undo || "Undo", role: "cancel" }],
      });
      pendingRemoval = { send, toast };
      toast.onDidDismiss().then((r) => {
        if(pendingRemoval?.toast !== toast) return; // already sent
        pendingRemoval = null;
        if(r.role === "cancel") this.privateState.removed = this.privateState.removed.filter((id) => !ids.includes(id));
        else send();
      });
      await toast.present();
    },
    /** A removal still inside its Undo time is sent now (the page is going away, or another one starts). */
    flushRemoval() {
      const p = pendingRemoval;
      if(!p) return;
      pendingRemoval = null;
      p.send();
      p.toast.dismiss().catch(() => undefined);
    },
    /** What is on the clipboard: a magnet link, an info hash or a link to a .torrent file. */
    async pasteAdd() {
      this.privateState.addMenu.open = false;
      let text = "";
      try { text = (await navigator.clipboard.readText()).trim(); }
      catch (e) { Utils.responseToast((Locale as any).pasteDenied || "The browser didn't allow reading the clipboard"); return; }
      if(/^magnet:\?/i.test(text) || /^[0-9a-f]{40}$/i.test(text) || /^[a-z2-7]{32}$/i.test(text)) FileHandler.readHashOrMagnet(text);
      else if(/^https?:\/\/\S+$/i.test(text)) {
        const loading = await loadingController.create({});
        await loading.present();
        FileHandler.readURL(text).catch((e: any) => Utils.responseToast(e?.message || "")).then(() => loading.dismiss());
      }
      else Utils.responseToast((Locale as any).pasteNothing || "No magnet link, hash or .torrent link on the clipboard");
    },
    pullRefresh() { Emitter.emit('refresh', false); },
    async findCrossSeeds(torrent: any) {
      const L: any = (Locale as any).crossSeed || {};
      Utils.responseToast(Locale.formatString(L.looking || "Looking for {0} on your indexers…", torrent.name) as string);
      try {
        const r = await vpnRequest('/vpn/crossseed', { id: torrent.id }, 180000);
        Utils.responseToast(r.added ? Locale.formatString(L.added || "{0} cross-seed(s) added", String(r.added)) as string : (L.none || "No identical copy found on your indexers"));
        if (r.added) Emitter.emit('refresh', true);
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
    },
    async torrentActions(id: number) {
      const torrent = this.getTorrentsByIds([id])[0];
      if(!torrent) return; // (removed meanwhile)
      Utils.pushState();
      // The selection, when this torrent is in it; otherwise just this one
      const inSelection = this.privateState.selection.includes(id);
      const selection = inSelection ? [...this.privateState.selection] : [torrent.id];

      let buttons = [
        {
          text: !inSelection ? Locale.actions.select : Locale.actions.selectAll,
          handler: () => {
            if(!inSelection){
              this.selectTorrent(torrent.id);
              this.privateState.anchor = torrent.id;
            }
            else {
              this.selectAll();
            }
          },
        },
        {
          text: Locale.actions.start,
          handler: () => this.torrentAction("start",selection)
        },
        {
          text: Locale.formatString(Locale.actions.startNow).toString(),
          handler: () => this.torrentAction("start-now",selection)
        },
        {
          text: Locale.actions.stop,
          handler: () => this.torrentAction("stop",selection)
        },
        {
          text: Locale.actions.reannounce,
          handler: () => this.torrentAction("reannounce",selection)
        },
        {
          text: Locale.actions.verify,
          handler: () => this.torrentAction("verify",selection)
        },
        {
          text: Locale.actions.setLocation,
          handler: () => this.setLocation(selection)
        },
        ...(TransmissionRPC.supportsLabels() ? [{
          text: Locale.bulk?.labels || "Labels…",
          handler: () => { this.bulkLabels(selection); }
        }] : []),
        {
          text: Locale.bulk?.priority || "Priority…",
          handler: () => { this.bulkPriority(selection); }
        },
        {
          text: Locale.bulk?.queueTop || "Move to top of queue",
          handler: () => this.torrentAction("queue-move-top", selection)
        },
        {
          text: Locale.bulk?.queueBottom || "Move to bottom of queue",
          handler: () => this.torrentAction("queue-move-bottom", selection)
        },
        ...(vpnHas('cross-seed') && selection.length == 1 && torrent.percentDone >= 1 ? [{
          text: (Locale as any).crossSeed?.find || "Find cross-seeds",
          handler: () => { this.findCrossSeeds(torrent); }
        }] : []),
        {
          text: Locale.actions.openInExplorer,
          handler: () => {
            TransmissionRPC.getTorrentDetails(torrent.id).then((details) => {
              const success = FileHandler.openExplorer(details);
              if(!success){
                Utils.responseToast(Locale.error.notFound);
              }
            });
          }
        },
        {
          text: Locale.actions.remove,
          role: 'destructive',
          handler: async ()  => {
            actionSheetController.dismiss();
            this.removeTorrents(selection)
          },
        },
        {
          text: Locale.actions.cancel,
          role: 'cancel'
        },
      ];

      if(!isPlatform("electron") || selection.length>1){
        buttons = buttons.filter((b) => b.text !== Locale.actions.openInExplorer);
      }

      const actionSheet = await actionSheetController
        .create({
          header: inSelection && selection.length>1 ? Locale.selection : torrent.name,
          buttons
        });
      return actionSheet.present();
    },
    async bulkLabels(torrentIds: Array<number>) {
      const list = this.getTorrentsByIds(torrentIds);
      const B = Locale.bulk || {};
      // Labels every selected torrent already has
      const common = (list[0]?.labels || []).filter((l: string) => list.every((t: any) => (t.labels || []).includes(l)));
      const parse = (v: string) => Array.from(new Set((v || "").split(",").map((x) => x.trim()).filter(Boolean)));
      const apply = async (labels: string[], mode: "add"|"remove"|"replace") => {
        try {
          if(mode=="replace"){
            await TransmissionRPC.torrentAction("set", torrentIds, { labels });
          }
          else {
            // One call per distinct result, so torrents keep their other labels
            const groups: Record<string, number[]> = {};
            for(const t of list){
              const cur: string[] = t.labels || [];
              const next = mode=="add" ? Array.from(new Set([...cur, ...labels])) : cur.filter((l) => !labels.includes(l));
              (groups[JSON.stringify(next)] = groups[JSON.stringify(next)] || []).push(t.id);
            }
            for(const [k, ids] of Object.entries(groups)){
              await TransmissionRPC.torrentAction("set", ids, { labels: JSON.parse(k) });
            }
          }
          Emitter.emit("refresh", false);
        }
        catch(e: any) {
          Utils.responseToast(e?.message || String(e));
        }
      };
      const alert = await alertController.create({
        header: Locale.labels || "Labels",
        subHeader: list.length + " " + LocaleController.getPlural("torrent", list.length),
        message: B.labelsHelp || "Separate labels with commas.",
        inputs: [{ name: "labels", type: "text", value: common.join(", "), placeholder: "movies, 4k" }],
        cssClass: "bulk-alert",
        buttons: [
          { text: Locale.actions.cancel, role: "cancel" },
          { text: B.removeThese || "Remove", handler: (d: any) => { apply(parse(d.labels), "remove"); } },
          { text: B.addThese || "Add", handler: (d: any) => { apply(parse(d.labels), "add"); } },
          { text: B.replace || "Replace", handler: (d: any) => { apply(parse(d.labels), "replace"); } },
        ],
      });
      return alert.present();
    },
    async bulkPriority(torrentIds: Array<number>) {
      const list = this.getTorrentsByIds(torrentIds);
      const P = (Locale as any).priority || {};
      const same = list.every((t: any) => t.bandwidthPriority === list[0]?.bandwidthPriority) ? list[0]?.bandwidthPriority : undefined;
      const alert = await alertController.create({
        header: P.priority || "Priority",
        subHeader: list.length + " " + LocaleController.getPlural("torrent", list.length),
        inputs: [[1, P.high || "High"], [0, P.normal || "Normal"], [-1, P.low || "Low"]].map(([v, l]) => ({
          type: "radio" as const, label: l as string, value: v, checked: same === v,
        })),
        buttons: [
          { text: Locale.actions.cancel, role: "cancel" },
          { text: Locale.ok || "OK", handler: (v: any) => {
            if(v === undefined) return;
            TransmissionRPC.torrentAction("set", torrentIds, { bandwidthPriority: v })
              .then(() => Emitter.emit("refresh", false))
              .catch((e: any) => Utils.responseToast(e?.message || String(e)));
          } },
        ],
      });
      return alert.present();
    },
    async setLocation(torrentIds: Array<number>) {
      const list = this.getTorrentsByIds(torrentIds);
      let downloadDir = list.every((val, i, arr) => val.downloadDir === arr[0].downloadDir) ? list[0].downloadDir : '';
      const modal = await modalController
        .create({
          component: LocationAlert,
          cssClass:"location-alert",
          enterAnimation:isPlatform("ios") ? iosEnterAnimation : mdEnterAnimation,
          leaveAnimation:isPlatform("ios") ? iosLeaveAnimation : mdLeaveAnimation,
          componentProps: {
            value:downloadDir,
          }
        })
      modal.onDidDismiss()
        .then((result) => {
          if(result.data){
            TransmissionRPC.torrentAction("set-location",torrentIds,result.data)
              .then(async (response) => {
                Utils.responseToast(response.result);
                list.forEach(t => t.downloadDir=result.data.location)
              })
              .catch((error) => {
                Utils.responseToast(error.message);
              })
          }
        })
      return modal.present();
    },
    changeTorrentPosition(id: number,up: boolean) {
      const pos = this.torrentOrderedList.findIndex((t: any) => t.id==id);
      if(pos < 0) return; // no longer in the list
      const invertWith = up ?  pos-1 : pos+1;
      if(invertWith>=0 && invertWith<this.torrentOrderedList.length){
        const newPos = Math.round(this.torrentOrderedList[invertWith].queuePosition);
        TransmissionRPC.torrentAction("set",[id],{"queuePosition":newPos})
          .then((response) => {
            Utils.responseToast(response.result)
            const move = UserSettings.state.reverse ? -0.1 : 0.1;
            const t = this.getTorrentsByIds([id])[0];
            if(t) t.queuePosition=up ? newPos-move : newPos+move;
          })
          .catch((error) => {
            Utils.responseToast(error.message);
          })
      }
    },
    async serverInformations() {
      if(this.connectionStatus.connected){
        Utils.pushState();
        const infos = TransmissionRPC.sessionArguments;
        const alert = await alertController
          .create({
            header: Locale.serverInformation,
            message: `
              <p>
                <b>${Locale.transmissionVersion}</b><br>
                ${infos.version}
              </p>
              <p>
                <b>${Locale.freeSpace}</b><br>
                ${Utils.formatBytes(infos["download-dir-free-space"])}
              </p>
              <p>
                <b>${Locale.port}</b><br>
                ${infos["peer-port"]}
              </p>
            `,
            buttons: [Locale.ok],
          });
        return alert.present();
      }
    },
    async serverConfiguration() {
      if(this.connectionStatus.connected){
        const modal = await modalController
        .create({
          component: ServerConfig
        })
        return modal.present();
      }
    },
    // Right-click, or a long press on a touch screen, opens the torrent's
    // menu: remove, start, stop, move, labels… and Select, to go on picking
    // more with taps.
    longPress(e: Event, id: number) {
      if(e){
        e.preventDefault();
      }
      this.privateState.needFallback = false;
      const touch = (e as any)?.pointerType === 'touch' || Date.now() - lastTouch < 1500;
      if(touch) this.pressMenu(id);
      else this.torrentActions(id);
    },
    longPressFallback(id: number) {
      if(!id){ 
        // Init fallback
        this.privateState.needFallback = true;
      }
      else if(this.privateState.needFallback) {
        // Touch, or a mouse button held down: the menu
        if(Date.now() - lastTouch < 1500) this.pressMenu(id);
        else this.torrentActions(id);
      }
    },
    pressMenu(id: number) {
      try { (navigator as any).vibrate?.(10); } catch (e) { /* no haptics here */ }
      pressed = true; pressedAt = Date.now(); // (the tap that ends the press doesn't open the torrent)
      if(document.querySelector("ion-action-sheet:not(.overlay-hidden)")) return; // one at a time
      // Lifting the finger mustn't tap the menu's backdrop and close it again
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener("click", swallow, true);
      setTimeout(() => document.removeEventListener("click", swallow, true), 400);
      this.torrentActions(id);
    },
    // Light/dark switch: saved like the setting in Settings
    toggleTheme() {
      const next = document.body.classList.contains('dark') ? "light" : "dark";
      const apply = () => {
        Utils.setTheme(next);
        UserSettings.state.colorScheme = next;
      };
      // Crossfade the whole page where the View Transitions API exists
      const doc = document as any;
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (doc.startViewTransition && !reduce) {
        doc.startViewTransition(apply);
      } else {
        apply();
      }
      UserSettings.saveSettings();
    },
    openAddMenu(e: Event) {
      this.privateState.addMenu.event = e;
      this.privateState.addMenu.open = true;
    },
    inputFile() {
      FileHandler.inputFile();
    },
    async inputMagnet() {
      const alert = await alertController
        .create({
          header: Locale.magnet,
          message: (Locale as any).pasteMagnet || "Paste a magnet link or an info hash",
          cssClass: "magnet-alert",
          inputs: [
            {
              type: 'textarea',
              name: 'link',
              placeholder: Locale.magnetLink
            }
          ],
          buttons: [
            {
              text: Locale.actions.cancel,
              role: 'cancel'
            },
            {
              text: Locale.ok,
              handler: (data: Record<string,any>) => {
                FileHandler.readHashOrMagnet(data.link);
              },
            },
          ],
        });
      return alert.present();
    },
    async inputURL() {
      const alert = await alertController
        .create({
          header: "URL",
          inputs: [
            {
              name: 'url',
              type: 'textarea',
              placeholder: Locale.torrentFileLink
            }
          ],
          buttons: [
            {
              text: Locale.actions.cancel,
              role: 'cancel'
            },
            {
              text: Locale.ok,
              handler: (data: Record<string,any>) => {
                loadingController.create({}).then(loading => {
                  loading.present();
                  FileHandler.readURL(data.url).then(() => {
                    loading.dismiss();
                  })
                });
              },
            },
          ],
        });
      return alert.present();
    }
  }
})
</script>

<style scoped>
#logo span {
  color:var(--ion-color-primary);
}



.typeahead {
  position: fixed;
  left: 50%;
  bottom: calc(76px + var(--ion-safe-area-bottom, 0px));
  transform: translateX(-50%);
  z-index: 20;
  padding: 6px 14px;
  border-radius: 10px;
  font: 600 15px/1.3 var(--ion-font-family);
  color: #fff;
  background: rgba(20, 28, 48, .86);
  box-shadow: 0 6px 20px rgba(0,0,0,.25);
  pointer-events: none;
  max-width: 70vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
}
.offline-bar {
  --min-height: 34px;
  --background: color-mix(in srgb, var(--ion-color-warning, #ffc409) 14%, var(--ion-background-color, #fff));
}
.offline-bar .offline-text {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  font-size: 13px;
  color: var(--ion-text-color);
}
.offline-bar .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ion-color-warning, #ffc409);
}
.offline-bar .dot.busy { animation: offline-pulse 1s ease-in-out infinite alternate; }
@keyframes offline-pulse { to { opacity: .3; } }
@media (prefers-reduced-motion: reduce) { .offline-bar .dot.busy { animation: none; } }
#torrentList .removed {
  display:none;
}

#footer ion-icon {
  vertical-align: middle;
}

#footer .text {
 padding:0 4px;
}

#footer  .bloc {
  white-space: nowrap;
  margin-right:4px;
}

#alt-speed {
  -webkit-transform: scaleX(-1);
  transform: scaleX(-1);
}

</style>