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
            <ion-button class="search-toggle" @click="toggleSearch()" fill="clear" :aria-label="Locale.search" :title="Locale.search">
              <ion-icon slot="icon-only" :ios="searchOutline" :md="searchSharp"></ion-icon>
            </ion-button>
            <ion-button class="theme-toggle" @click="toggleTheme()" fill="clear"
              :aria-label="privateState.isDark ? Locale.lightMode : Locale.darkMode"
              :title="privateState.isDark ? Locale.lightMode : Locale.darkMode">
              <ion-icon slot="icon-only" :icon="privateState.isDark ? sunnyOutline : moonOutline"></ion-icon>
            </ion-button>
          </ion-buttons>
        </template>
        <template v-if="privateState.viewSearch">
          <ion-searchbar id="search" show-cancel-button="always" v-model="privateState.search" @ionCancel="toggleSearch()" :placeholder="Locale.search" :cancel-button-text="Locale.actions.cancel"></ion-searchbar>
        </template>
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
          <ion-icon slot="start" :ios="documentOutline" :md="documentSharp"></ion-icon>
          <ion-label>{{ Locale.torrentFile }}</ion-label>
        </ion-item>
        <ion-item button :detail="false" @click="inputMagnet()">
          <ion-icon slot="start" :ios="magnetOutline" :md="magnetSharp"></ion-icon>
          <ion-label>{{ Locale.magnetLink }}</ion-label>
        </ion-item>
        <ion-item button :detail="false" @click="inputURL()">
          <ion-icon slot="start" :ios="linkOutline" :md="linkSharp"></ion-icon>
          <ion-label>URL</ion-label>
        </ion-item>
      </ion-list>
    </ion-popover>

    <ConnectionStatus
      v-if="!connectionStatus.connected"
      v-on:retry="retry()">
    </ConnectionStatus>

    <VirtualScroll v-else id="torrentList" :fullscreen="true" :items="torrentOrderedList" :item-size="itemSize" key-field="id">
      <template v-slot:start>
        <div id="top" v-if="torrentOrderedList.length>0 || privateState.search!=''">
          <span class="summary">
            {{ torrentSelectedList.length }}
            {{ LocaleController.getPlural("torrent",torrentSelectedList.length) }} ·
            {{ Utils.formatBytes(totalSize) }}
          </span>
          <button type="button" class="sort" @click="openOrderPopover" :aria-label="Locale.sort">
            <ion-icon :ios="swapVerticalOutline" :md="swapVerticalSharp"></ion-icon>
            {{ Locale.sort }}
          </button>
        </div>
      </template>

      <template v-slot:default="{item}">
        <Torrent 
          :attr-id="item.id"
          :torrent="item"
          v-on:switch="switchTorrentState"
          @click="torrentClick(item)"
          @contextmenu="longPress($event,item.id)" 
          v-longpress="longPressFallback"
          :class="{ 
            selected: privateState.selection.includes(item.id),
            removed: privateState.removed.includes(item.id)
          }">
        </Torrent>
      </template>

      <!-- Shown when the list is empty -->
      <template v-slot:empty>
        <div class="empty-state">
          <div class="empty-icon">
            <img v-if="privateState.search=='' && torrentList.length==0" :src="logoSrc" alt="">
            <ion-icon v-else :ios="searchOutline" :md="searchSharp"></ion-icon>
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
          <ion-fab-button>
            <ion-icon :icon="add"></ion-icon>
          </ion-fab-button>
          <ion-fab-list side="top">
            <ion-fab-button color="light" :data-desc="Locale.torrentFile" @click="inputFile()">
              <ion-icon :ios="documentOutline" :md="documentSharp"></ion-icon>
            </ion-fab-button>
            <ion-fab-button color="light" :data-desc="Locale.magnet" @click="inputMagnet()">
              <ion-icon :ios="magnetOutline" :md="magnetSharp"></ion-icon>
            </ion-fab-button>
            <ion-fab-button color="light" data-desc="URL" @click="inputURL()">
              <ion-icon :ios="linkOutline" :md="linkSharp"></ion-icon>
            </ion-fab-button>
          </ion-fab-list>
        </ion-fab>
      </template>
    </VirtualScroll>

    <ion-footer v-if="connectionStatus.connected" :translucent="true">
      <ion-toolbar v-if="privateState.selection.length>0" id="footer" color="primary">
        <ion-buttons slot="start">
          <ion-button fill="clear" @click="cancelSelection()">
            <ion-icon slot="icon-only" :ios="closeOutline" :md="closeSharp"></ion-icon>
          </ion-button>
        </ion-buttons>
        <div class="text">
          {{ privateState.selection.length }}
          {{ LocaleController.getPlural("selected",privateState.selection.length) }}
        </div>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="torrentActions(privateState.selection[0])">
            <ion-icon slot="icon-only" :ios="ellipsisVerticalOutline" :md="ellipsisVerticalSharp"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>

      <ion-toolbar v-else id="footer">
        <ion-buttons slot="start">
          <ion-button fill="clear" @click="serverConfiguration()" :aria-label="Locale.serverConfig" :title="Locale.serverConfig">
            <ion-icon slot="icon-only" :ios="constructOutline" :md="constructSharp"></ion-icon>
          </ion-button>
          <ion-button fill="clear" id="alt-speed" :class="{ active: altSpeedEnabled() }" @click="switchAltSpeed()" :aria-label="Locale.altSpeed" :title="Locale.altSpeed" :aria-pressed="altSpeedEnabled()">
            <ion-icon 
              slot="icon-only"
              :color="altSpeedEnabled() ? 'primary' : undefined"
              :ios="altSpeedEnabled() ? speedometer : speedometerOutline"
              :md="speedometerSharp">
            </ion-icon>
          </ion-button>
          <ion-button fill="clear" @click="serverInformations()" :aria-label="Locale.serverInformation" :title="Locale.serverInformation">
            <ion-icon slot="icon-only" :ios="informationCircleOutline" :md="informationCircleSharp"></ion-icon>
          </ion-button>
        </ion-buttons>
        <ion-buttons slot="end">
          <div class="speeds">
            <span class="speed down" :title="Locale.downloadSpeed">
              <ion-icon :icon="arrowDownOutline"></ion-icon> {{ Utils.formatBytes(downloadSpeed(),1,true) }}
            </span>
            <span class="speed up" :title="Locale.uploadSpeed">
              <ion-icon :icon="arrowUpOutline"></ion-icon> {{ Utils.formatBytes(uploadSpeed(),1,true) }}
            </span>
          </div>
          <ion-button fill="clear" @click="openStatsPopover" :aria-label="Locale.statistics" :title="Locale.statistics">
            <ion-icon slot="icon-only" :ios="analyticsOutline" :md="analyticsSharp"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-footer>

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
  
} from 'ionicons/icons';
import ConnectionStatus from './components/ConnectionStatus.vue';
import TorrentDetails from './TorrentDetails.vue'
import LocationAlert from './components/LocationAlert.vue';
import ServerConfig from './ServerConfig.vue'
import VirtualScroll from './components/VirtualScroll.vue'
import Torrent from './components/Torrent.vue'
import OrderPopover from './components/OrderPopover.vue'
import StatsPopover from './components/StatsPopover.vue'
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from "../services/UserSettings";
import { FileHandler } from "../services/FileHandler";
import { LocaleController } from "../services/LocaleController";
import { Shortcuts } from '../services/Shortcuts';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { Emitter } from "../services/Emitter";
import { iosEnterAnimation } from '@ionic/core/dist/collection/components/modal/animations/ios.enter';
import { iosLeaveAnimation } from '@ionic/core/dist/collection/components/modal/animations/ios.leave';
import { mdEnterAnimation } from '@ionic/core/dist/collection/components/modal/animations/md.enter';
import { mdLeaveAnimation } from '@ionic/core/dist/collection/components/modal/animations/md.leave';

import * as _ from 'lodash';

export default defineComponent({
  name: 'list',
  data() {
    return {
      torrentList:[] as Array<any>,
      filter:0,
      filterLabel:"",
      filterIds:[] as number[],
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
        altSpeedEnabled:false
      }
    }
  },
  components: {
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
    torrentSelectedList: function(): Array<any> {
      let list = this.torrentList;
      const filter = this.filter;
      const removed = this.privateState.removed;
      const selection = this.privateState.selection;

      if(this.filterIds.length>0){
        list = _.filter(list, (o) => {
          return this.filterIds.includes(o.id)
        });
      }

      // Filter list by selected filter
      list = _.filter(list, function(o) {
        if(removed.includes(o.id)) return false; // Don't list removed torrents
        return filter==9 ? selection.includes(o.id) : Utils.getTorrentFilters(o).includes(filter)
      });

      // Filter list by search value
      if(this.privateState.search!=""){
        const search=this.privateState.search.toLowerCase();
        list = _.filter(list, function(o) {
          let include=false;
          if(UserSettings.state.searchByName){
            include=o.name.toLowerCase().replace(/\./g,' ').indexOf(search.replace(/\./g,' ')) >= 0;
          }
          if(UserSettings.state.searchByDirectory && !include){
            include=o.downloadDir.toLowerCase().indexOf(search) >= 0;
          }
          return include;
        });
      }

      return list
    },
    torrentOrderedList: function (): Array<any> {
      const orders = [this.sharedState.reverse ? 'desc' : 'asc'] as Array<any>;
      if(this.sharedState.orderBy=="name"){
        return _.orderBy(this.torrentSelectedList, [torrent => torrent.name.toString().toLowerCase()], orders);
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
    itemSize() {
      return UserSettings.state.compactMode ? 46 : 72;
    },
    totalSize: function (): any {
      return this.torrentSelectedList.reduce(function(sum, current) {
        return sum + (current.percentDone * current.sizeWhenDone);
      }, 0);
    }
  },
  setup() {
    return { 
      // Bound so webpack doesn't bundle it (served next to index.html)
      logoSrc: "./assets/icon/favicon.svg",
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
    }
  },
  async created() {
    this.torrentList = inject('torrentList') as any;
    this.filter = inject('filter') as number;
    this.filterLabel = inject('filterLabel') as string;
    this.filterIds = inject('filterIds') as Array<number>;
    this.connectionStatus = inject('connectionStatus') as Record<string,any>;
  },
  unmounted() {
    this.themeObserver?.disconnect();
  },
  mounted() {
    // Keep the sun/moon icon in sync with the theme, however it changes
    // (this button, Settings, or the system following "default")
    const syncTheme = () => { this.privateState.isDark = document.body.classList.contains('dark') };
    syncTheme();
    this.themeObserver = new MutationObserver(syncTheme);
    this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    Emitter.on('switch', (id: any) => this.switchTorrentState(id) )
    Emitter.on('clear-selection', this.cancelSelection)
    Emitter.on('torrent-position', (data: any) => this.changeTorrentPosition(data.id,data.up));
    Emitter.on('add-torrent', this.inputFile);
    Emitter.on('add-magnet', this.inputMagnet);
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
    async torrentClick(torrent: Record<string, any>) {
      if(this.privateState.selection.length>0 || Shortcuts.isPressed("Shift")) {
        this.selectTorrent(torrent.id);
      }
      else {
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
    switchAltSpeed(){
      TransmissionRPC.setSession({"alt-speed-enabled":!this.altSpeedEnabled()})
        .then((response) => {
          Utils.responseToast(response.result)
          this.privateState.altSpeedEnabled=!this.privateState.altSpeedEnabled;
        })
    },
    torrentAction(action: string, torrentIds: Array<number>){
      TransmissionRPC.torrentAction(action,torrentIds)
        .then((response) => {
          Utils.responseToast(response.result)
          for (const torrent of this.getTorrentsByIds(torrentIds)) {
            torrent.status=Utils.actionStatusResult(action,torrent.status,torrent.percentDone);
          }
        })
        .catch((error) => {
          Utils.responseToast(error.message);
        })
    },
    getTorrentsByIds(torrentIds: Array<number>): Array<any>{
      return _.filter(this.torrentList, function (o) { return torrentIds.includes(o.id) })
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
        for(const torrent of this.torrentOrderedList){
          this.selectTorrent(torrent.id,false);
        }
      }
    },
    cancelSelection() {
      this.privateState.selection=[];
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
              text: Locale.prompt.confirm,
              handler: (data: Array<string>) => {
                TransmissionRPC.torrentAction("remove",torrentIds,{'delete-local-data':data.includes("deleteData")})
                  .then((response) => {
                    Utils.responseToast(response.result);
                    for (const torrent of selectedTorrents) {
                      this.privateState.removed.push(torrent.id);
                    }
                    this.cancelSelection();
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
    async torrentActions(id: number) {
      Utils.pushState();
      const torrent = this.getTorrentsByIds([id])[0];
      const selection = this.privateState.selection.length>0 ? this.privateState.selection : [torrent.id];

      let buttons = [
        {
          text: (this.privateState.selection.length==0) ? Locale.actions.select : Locale.actions.selectAll,
          handler: () => {
            if(this.privateState.selection.length==0){
              this.selectTorrent(torrent.id);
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
        buttons.splice(7, 1);
      }

      const actionSheet = await actionSheetController
        .create({
          header: (this.privateState.selection.length==0) ? torrent.name : Locale.selection,
          buttons
        });
      return actionSheet.present();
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
      let pos = -1;
      let found = false;
      while(!found && pos < this.torrentOrderedList.length){
        pos++;
        if(this.torrentOrderedList[pos].id==id){
          found=true;
        }
      }
      const invertWith = up ?  pos-1 : pos+1;
      if(invertWith>=0 && invertWith<this.torrentOrderedList.length){
        const newPos = Math.round(this.torrentOrderedList[invertWith].queuePosition);
        TransmissionRPC.torrentAction("set",[id],{"queuePosition":newPos})
          .then((response) => {
            Utils.responseToast(response.result)
            const move = UserSettings.state.reverse ? -0.1 : 0.1;
            this.getTorrentsByIds([id])[0].queuePosition=up ? newPos-move : newPos+move;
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
    longPress(e: Event, id: number) {
      if(e){
        e.preventDefault();
      }
      this.privateState.needFallback = false;
      this.torrentActions(id);
    },
    longPressFallback(id: number) {
      if(!id){ 
        // Init fallback
        this.privateState.needFallback = true;
      }
      else if(this.privateState.needFallback) {
        this.torrentActions(id)
      }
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
          message: "BitTorrent info hash (BTIH)",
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

#top {
  text-align: left;
  color:var(--ion-color-medium);
}

#top ion-icon {
  vertical-align: top;
}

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