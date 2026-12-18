<template>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="modalClose()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ multiple ? Locale.addTorrents : Locale.addTorrent }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="serverList()" fill="clear" :aria-label="Locale.servers">
            <ion-icon slot="icon-only" :icon="serverOutline"></ion-icon>
          </ion-button>
          <ion-button @click="add()" fill="clear" :disabled="!connectionStatus.connected || !!dirError" :aria-label="Locale.add">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment mode="md" ref="tabs" @ionChange="tabController.setTab($event.detail.value)" v-model="tabController.state.selectedTab" scrollable>
          <ion-segment-button value="0" id="tab1">
            <ion-label>{{ Locale.general }}</ion-label>
          </ion-segment-button>
          <ion-segment-button value="1" v-if="!multiple" :disabled="!data.files" id="tab2">
            <ion-label>{{ Locale.files }}</ion-label>
          </ion-segment-button>
          <ion-segment-button value="1" v-else id="tab2">
            <ion-label class="text-transform">{{ LocaleController.getForm("torrent","other") }}</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ConnectionStatus 
      v-if="connectionStatus.loading || connectionStatus.error!=''"
      v-on:retry="retry()">
    </ConnectionStatus>

    <div class="swiper" ref="swiper" v-show="connectionStatus.connected">
      <div class="swiper-wrapper">
        <!-- General tab --> 
        <div class="swiper-slide" role="tabpanel" aria-labelledby="tab1" :aria-hidden="tabController.state.selectedTab!=0">

          <ion-content class="ion-padding" ref="content">

            <ion-list>
              <ion-list-header>
                <ion-label>
                  {{ Locale.preset }}
                </ion-label>
              </ion-list-header>

              <div id="presets" class="swiper-no-swiping">

                <ion-chip @click="addPreset()">
                  <ion-label>{{ Locale.add }}</ion-label>
                  <ion-icon :ios="addCircleOutline" :md="addCircleOutline"></ion-icon>
                </ion-chip>

                <ion-chip v-for="(preset,name) in presets" :key="name" @click="selectPreset(name)" :color="selectedPreset==name ? 'primary' : undefined">
                  <ion-label>{{name}}</ion-label>
                  <ion-icon :ios="closeCircleOutline" :md="closeCircleOutline" @click="removePreset(name,$event)"></ion-icon>
                </ion-chip>
              </div>
            </ion-list>

            <ion-list>
              <ion-list-header>
                <ion-label>
                  {{ Locale.options }}
                </ion-label>
              </ion-list-header>

              <ion-item class="autocomplete" v-if="connectionStatus.connected">
                <ion-label position="floating">{{ Locale.downloadDir }}</ion-label>
                <autocomplete 
                  :value="settings.downloadDir"
                  :items="downloadDirSuggestions"
                  :removable="DownloadDirs.state.recent"
                  :removeLabel="Locale.forgetDirectory"
                  :placeholder="defaultDownloadDir"
                  v-on:update="setDownloadDir"
                  v-on:remove="forgetDownloadDir">
                </autocomplete>
              </ion-item>
              <p v-if="dirError" class="ion-padding-horizontal small free-space low">{{ dirError }}</p>
              <p v-else-if="freeSpace!==null" :class="{ 'ion-padding-horizontal':true, small:true, 'free-space':true, low:notEnoughSpace }">
                <template v-if="notEnoughSpace">
                  {{ Locale.formatString(Locale.notEnoughSpace, Utils.formatBytes(wantedSize), Utils.formatBytes(freeSpace)) }}
                </template>
                <template v-else>
                  {{ Locale.formatString(Locale.freeSpaceOnDisk, Utils.formatBytes(freeSpace)) }}
                </template>
              </p>

              <ion-item>
                <ion-label>{{ Locale.actions.start }}</ion-label>
                <span class="swiper-no-swiping" slot="end">
                  <ion-toggle v-model="settings.start"></ion-toggle>
                </span>
              </ion-item>

              <ion-item v-if="labelsSupported">
                <ion-label position="floating">{{ Locale.labels }}</ion-label>
                <ion-input v-model="labelsText" :placeholder="Locale.labelsHint" autocapitalize="off"></ion-input>
              </ion-item>

              <ion-item v-if="sequential!==undefined">
                <ion-label class="ion-text-wrap">{{ Locale.sequentialDownload }}</ion-label>
                <span class="swiper-no-swiping" slot="end">
                  <ion-toggle v-model="sequential"></ion-toggle>
                </span>
              </ion-item>

              <ion-item>
                <ion-label>
                  {{ Locale.priority.priority }}
                </ion-label>
                <ion-select v-model="settings.bandwidthPriority" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
                  <ion-select-option :value="1">{{ Locale.priority.high }}</ion-select-option>
                  <ion-select-option :value="0">{{ Locale.priority.normal }}</ion-select-option>
                  <ion-select-option :value="-1">{{ Locale.priority.low }}</ion-select-option>
                </ion-select>
              </ion-item>

              <p>
                <ion-list-header>
                  <ion-label>
                    {{ Locale.information }}
                  </ion-label>
                </ion-list-header>

                <ion-item v-if="multiple">
                  <ion-label class="label no-wrap">
                    <div class="text-transform">{{ LocaleController.getForm("torrent","other") }}</div>
                    <span class="selectable">{{files.length}}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="type=='url' && !multiple">
                  <ion-label class="label no-wrap">
                    <div>URL</div>
                    <span class="selectable">{{files[0].torrent}}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="data.name">
                  <ion-label class="label no-wrap">
                    <div>{{ Locale.name }}</div>
                    <span class="selectable">{{data.name}}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="totalSize">
                  <ion-label class="label">
                    <div>{{ Locale.totalSize }}</div>
                    <span class="selectable">{{Utils.formatBytes(totalSize)}}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="data.files">
                  <ion-label class="label">
                    <div>{{ Locale.files }}</div>
                    <span class="selectable">{{ data.files.length }}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="data.length && data.pieceLength">
                  <ion-label class="label">
                    <div>{{ Locale.pieces }}</div>
                    <span class="selectable">{{ Math.ceil(data.length/data.pieceLength) }} x {{ Utils.formatBytes(data.pieceLength) }}</span>
                  </ion-label>
                </ion-item>
                
                <ion-item v-if="data.comment">
                  <ion-label class="label no-wrap">
                    <div>{{ Locale.comment }}</div>
                    <span class="selectable" v-html="Utils.autoLink(data.comment)"></span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="data.infoHash">
                  <ion-label class="label no-wrap">
                    <div>{{ Locale.hash }}</div>
                    <span class="selectable">{{data.infoHash}}</span>
                  </ion-label>
                </ion-item>

                <ion-item v-if="data.announce && data.announce.length>0">
                  <ion-label class="label no-wrap">
                    <div>{{ Locale.tracker.one }}</div>
                    <span class="selectable">{{ Utils.trackerDomain(data.announce[0]).domain }}</span>
                  </ion-label>
                </ion-item>
              </p>

            </ion-list>
          </ion-content>

        </div>
        <!-- Files tab -->
        <div class="swiper-slide" v-if="!multiple && data.files" role="tabpanel" aria-labelledby="tab2" :aria-hidden="tabController.state.selectedTab!=1">
          <Files :actions="false" v-on:changeDirectory="changeDirectory"></Files>
        </div>
        <!-- Torrents tab -->
        <div class="swiper-slide" v-if="multiple" role="tabpanel" aria-labelledby="tab2" :aria-hidden="tabController.state.selectedTab!=1">
          <VirtualScroll v-bind="$attrs" :items="files" :item-size="64">
            <template v-slot:default="{item}">
              <div class="torrent">
                <div class="side">
                  <ion-checkbox
                    v-bind="checkedAttributes(item.data.infoHash)"
                    v-on:ionChange="checboxUpdate($event,item.data.infoHash)">
                  </ion-checkbox>
                </div>
                <div class="middle" @click="fileTitle(item.data.name || item.torrent)" @contextmenu="fileTitle(item.data.name || item.torrent, $event)">
                  <div class="name">
                    {{item.data.name || item.torrent}}
                  </div>
                  <div class="details">
                    <ion-icon color="medium" :ios="documentOutline" :md="documentOutline"></ion-icon>

                    {{ Utils.formatBytes(item.data.length) }}
                  </div>
                </div>
              </div>
            </template>
          </VirtualScroll>
        </div>
      </div>
    </div>
    
</template>

<script lang="ts">
import { defineComponent, computed, inject } from 'vue';
import { 
  modalController,
  alertController,
  loadingController,
  actionSheetController,
  IonContent, 
  IonHeader, 
  IonTitle, 
  IonToolbar,
  IonButton,
  IonButtons,
  IonBackButton,
  IonList,
  IonListHeader,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonToggle,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonIcon,
  IonCheckbox,
  IonChip
} from '@ionic/vue';
import {
  checkmarkOutline,
  checkmarkSharp,
  documentOutline,
  documentSharp,
  closeCircleOutline,
  closeCircleSharp,
  addCircleOutline,
  addCircleSharp,
  serverOutline,
  serverSharp
} from 'ionicons/icons';
import ConnectionStatus from './components/ConnectionStatus.vue';
import Autocomplete from './components/Autocomplete.vue';
import VirtualScroll from './components/VirtualScroll.vue';
import Files from './components/Files.vue';
import Preset from './Preset.vue';
import TabController from '../services/TabController';
import { Utils, ownModal, closeOwn } from "../services/Utils";
import { Locale } from "../services/Locale";
import { LocaleController } from "../services/LocaleController";
import { Emitter } from "../services/Emitter";
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from '../services/UserSettings';
import { DownloadDirs } from '../services/DownloadDirs';
import { _ } from '../services/lodash';

export default defineComponent({
  name: 'AddTorrent',
  props: ["files","type","auto"],
  components: { 
    ConnectionStatus,
    Autocomplete,
    Files,
    VirtualScroll,
    IonContent, 
    IonHeader, 
    IonTitle, 
    IonToolbar,
    IonButton,
    IonButtons,
    IonBackButton,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonInput,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonIcon,
    IonCheckbox,
    IonChip,
  },
  data() {
    return {
      duplicates: 0,
      sent: 0,
      settings:{
        start:true,
        bandwidthPriority:0,
        downloadDir:"",
      },
      defaultDownloadDir:"",
      // Transmission 4.1+: download in order. Kept outside settings so a
      // preset can't wipe it; starts from the server's default.
      sequential: undefined as boolean|undefined,
      labelsText: "",
      labelsSupported: TransmissionRPC.supportsLabels(),
      currentDirectory:"",
      fileStats:[] as Array<any>,
      // Free space where the files will go (null: unknown, e.g. folder not created yet)
      freeSpace: null as number|null,
      freeSpaceTimer: 0 as any,
      notWanted:[] as Array<string>,
      presets:{} as Record<string,any>,
      selectedPreset:"",
      connectionStatus: {} as Record<string,any>,
    }
  },
  computed: {
    multiple(): boolean {
      return this.files.length>1
    },
    data(): Record<string,any> {
      return this.multiple ? {} : this.files[0].data;
    },
    downloadDirSuggestions(): Array<string> {
      const serverDirs = TransmissionRPC.persistentData ? TransmissionRPC.persistentData.downloadDir : [];
      return DownloadDirs.suggestions(serverDirs, this.defaultDownloadDir);
    },
    // Size of the files that will actually be downloaded
    wantedSize(): number|null {
      if(this.multiple) return this.totalSize;
      if(!this.fileStats || this.fileStats.length==0) return null;
      let sum = 0;
      this.fileStats.forEach((f: Record<string,any>, i: number) => {
        if(f.wanted) sum += (this.data.files[i]?.length ?? f.length ?? 0);
      });
      return sum;
    },
    dirError(): string {
      const dir = (this.settings.downloadDir || "").trim();
      return dir && !Utils.isAbsolutePath(dir) ? Locale.pathMustBeAbsolute : "";
    },
    notEnoughSpace(): boolean {
      return this.freeSpace!==null && this.wantedSize!==null && this.wantedSize > this.freeSpace;
    },
    totalSize(): number|null {
      let result=0;
      this.files.forEach((file: Record<string,any>) => {
        result=result+file.data.length
      })
      return result>0 ? result : null;
    }
  },
  provide() {
    return {
      id: -1,
      details: this.data,
      fileStats: this.data.files,
      currentDirectory: computed(() => this.currentDirectory)
    } 
  },
  setup() {
    Utils.pushState();
    
    const tabController = new TabController();

    return { 
      Locale,
      LocaleController,
      Utils,
      tabController,
      TransmissionRPC,
      DownloadDirs,
      checkmarkOutline,
      checkmarkSharp,
      documentOutline,
      documentSharp,
      closeCircleOutline,
      closeCircleSharp,
      addCircleOutline,
      addCircleSharp,
      serverOutline,
      serverSharp
    }
  },
  async created() {
    this.connectionStatus = inject('connectionStatus') as Record<string,any>;
    // Add without asking: straight in; the screen shows only on a problem
    // (any error on the way included, so it never stays up unseen).
    if(!this.auto) return this.prepare();
    let ok = false;
    try {
      await this.prepare();
      // Too big for the disk: the screen shows, with its warning
      await this.checkFreeSpace();
      ok = !this.notEnoughSpace && await this.add();
    }
    catch(e: any) {
      Utils.responseToast(e?.message || "");
    }
    if(!ok) this.reveal();
  },
  unmounted() {
    this.tabController.destroy();
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);

    this.tabController.init(this.$refs.swiper, this.$refs.tabs);
  },
  methods: {
    reveal() {
      const el = ownModal(this);
      if(!el) return;
      el.classList.remove('quick-add');
      el.backdropDismiss = true;
    },
    async prepare() {

    if(!this.multiple && this.data.files){
      this.fileStats = _.clone(this.data.files);
      this.fileStats.forEach((file: Record<string,any>) => {
        file.wanted=true;
        file.name=file.path;
      });
    }

    this.presets = await UserSettings.loadPresets();
    this.defaultDownloadDir = await TransmissionRPC.getSessionArgument('download-dir');
    this.checkFreeSpace();
    if(TransmissionRPC.supportsSequential()){
      this.sequential = !!TransmissionRPC.sessionArguments.sequential_download;
    }

    await DownloadDirs.load();

    if(UserSettings.state.rememberSelectedPreset){
      this.selectPreset(UserSettings.state.selectedPreset);
    }

    // Pre-fill the last directory used on this server, unless a preset
    // already chose one
    if(UserSettings.state.rememberDownloadDir && this.settings.downloadDir=="" && Utils.isAbsolutePath(DownloadDirs.state.last)){
      this.settings.downloadDir = DownloadDirs.state.last;
    }
    // Otherwise start from the server's own download directory
    if(this.settings.downloadDir=="" && Utils.isAbsolutePath(this.defaultDownloadDir)){
      this.settings.downloadDir = this.defaultDownloadDir;
    }
    this.checkFreeSpace();
  },
    modalClose() {
      // This add screen's own modal (several can be open with Add without asking)
      if(ownModal(this)) closeOwn(this);
    },
    retry() {
      Emitter.emit("refresh",true);
    },
    changeDirectory(directory: string) {
      this.currentDirectory=directory;
    },
    setDownloadDir(directory: string) {
      this.settings.downloadDir=directory;
      this.scheduleFreeSpace();
    },
    scheduleFreeSpace() {
      clearTimeout(this.freeSpaceTimer);
      this.freeSpaceTimer = setTimeout(() => this.checkFreeSpace(), 400);
    },
    async checkFreeSpace() {
      const path = (this.settings.downloadDir || this.defaultDownloadDir || "").trim();
      if(!path || !Utils.isAbsolutePath(path) || !this.connectionStatus.connected){
        this.freeSpace = null;
        return;
      }
      try {
        const r = await TransmissionRPC.rpcCall("free-space", { path }, true, true);
        // Only keep the answer if the folder hasn't changed meanwhile
        if(path === (this.settings.downloadDir || this.defaultDownloadDir || "").trim()){
          this.freeSpace = r.result=="success" ? r.arguments["size-bytes"] : null;
        }
      }
      catch {
        this.freeSpace = null;
      }
    },
    forgetDownloadDir(directory: string) {
      DownloadDirs.forget(directory);
    },
    fileTitle(title: string, e?: Event){
      if(e){
        e.preventDefault();
      }
      Utils.responseToast(title)
    },
    checkedAttributes(hash: string) {
      return {
        checked:!this.notWanted.includes(hash)
      }
    },
    checboxUpdate(e: any, hash: string) {
      if(e.detail.checked){
        this.notWanted.splice(this.notWanted.indexOf(hash), 1);
      }
      else {
        this.notWanted.push(hash)
      }
    },
    async add(): Promise<boolean> {
      let error = false;
      this.duplicates = 0;
      this.sent = 0;

      const args = {
        paused:!this.settings.start
      } as Record<string,any>;
      
      if(this.settings.downloadDir.trim()!=""){
        if(!Utils.isAbsolutePath(this.settings.downloadDir)){
          if(this.auto) Utils.responseToast((Locale as any).folderNotFull || "The download folder must be a full path, starting with /");
          return false;
        }
        args["download-dir"]=this.settings.downloadDir.trim();
      }

      if(this.sequential!==undefined){
        args.sequential_download=this.sequential;
      }

      const labels = [...new Set(this.labelsText.split(",").map((x: string) => x.trim()).filter(Boolean))];
      if(this.labelsSupported && labels.length>0){
        args.labels=labels;
      }

      const wanted=[];
      const unwanted=[];

      for(const file in this.fileStats){
        const id = parseInt(file);

        if(this.fileStats[id].wanted){
          wanted.push(id);
        }
        else {
          unwanted.push(id);
        }
      }

      if(wanted.length>0){
        args["files-wanted"]=wanted;
      }
      if(unwanted.length>0){
        args["files-unwanted"]=unwanted;
      }
      
      const loading = await loadingController.create({});
      await loading.present();
      
      await this.sendFiles(args)
        .catch((e: Error) => {
          Utils.responseToast(e.message);
          error = true;
        });

      await loading.dismiss();

      if(!error){
        if(UserSettings.state.rememberDownloadDir){
          // (Added already: a failure here mustn't make it look otherwise)
          await DownloadDirs.remember(this.settings.downloadDir || this.defaultDownloadDir).catch(() => undefined);
        }
        // Reload the server's directory list on next refresh
        TransmissionRPC.invalidatePersitentData();
        if(this.sent>0 && this.duplicates==this.sent){
          Utils.responseToast((Locale as any).alreadyAdded || "Already in the list");
        } else {
          Utils.responseToast("success");
        }
        this.modalClose();
      }
      return !error;
    },
    async sendFiles(args: Record<string,any>){
      for(const torrentFile of this.files) {
        if(!this.notWanted.includes(torrentFile.data.infoHash)){
          await this.send(args,torrentFile.torrent)
            .then(async (result) => {
              this.sent++;
              if(result?.arguments?.["torrent-duplicate"]) this.duplicates++;
              await this.applyPreset(result.arguments);
            })
            .catch((e) => {
              throw new Error(this.multiple ? `${e.message}: ${torrentFile.data.name}` : e.message);
            })
        }
      }
    },
    send(args: Record<string,any>,torrent:string) {
      switch (this.type) {
        case "magnet":
        case "url":
          args.filename=torrent
          break;
        case "file":
          args.metainfo=torrent
          break;
      }

      return TransmissionRPC.torrentAdd({...this.settings, ...args});
    },
    selectPreset(name: string){
      this.selectedPreset = this.selectedPreset==name ? "" : name;
      UserSettings.setValue("selectedPreset", this.selectedPreset, true);
      if(this.selectedPreset!=""){
        this.settings = {...this.presets[name]};
      }
      else {
        this.settings = {
          start:true,
          bandwidthPriority:0,
          downloadDir:""
        }
      }
    },

    async applyPreset(args: Record<string,any>) {
      if(args["torrent-added"] && this.presets[this.selectedPreset]){
        if(this.presets[this.selectedPreset].other.downloadLimited || this.presets[this.selectedPreset].other.uploadLimited){
          await TransmissionRPC.torrentAction("set",[args["torrent-added"].id],this.presets[this.selectedPreset].other)
            .catch((error) => {
              Utils.responseToast(error.message);
            })
        }
      }
    },

    async addPreset() {
      const modal = await modalController
        .create({
          component: Preset
        })
      modal.onDidDismiss()
          .then(async () => {
            this.presets = await UserSettings.loadPresets();
          })
      return modal.present();
    },
    async removePreset(name: string, e: Event) {
      e.stopPropagation();
      const alert = await alertController
        .create({
          header: Locale.prompt.confirmation,
          message: Locale.formatString(Locale.prompt.delete,`"${name}"`) as string,
          buttons: [
            {
              text: Locale.actions.cancel,
              role: 'cancel'
            },
            {
              text: Locale.prompt.confirm,
              handler: () => {
                delete this.presets[name];
                UserSettings.savePresets(this.presets);
              },
            },
          ],
        });
      return alert.present();
    },
    async serverList() {
      const list = await UserSettings.loadServerList();
      const selected = UserSettings.state.selectedServer;

      const buttons: Array<Record<string,any>> = list.map((l,i) => {
        return {
          text: l.name,
          role: i==selected ? 'selected' : null,
          handler: () => {
            Emitter.emit("select-server", i);
          }
        }
      })
      buttons.push({
        text: Locale.actions.cancel,
        role: 'cancel'
      })

      const actionSheet = await actionSheetController
        .create({
          header: Locale.servers,
          buttons
        });
      return actionSheet.present();
    }
  },
});
</script>

<style scoped>
ion-content {
  text-align: initial;
}

p {
  margin-top: 16px;
  margin-bottom: 0px;
}

.autocomplete {
  overflow: visible;
  z-index: 100;
}

.label {
  /* Label above value: same type and height as a label above a field.
     8 + 18 + 21 + 8 + 1px divider = 56px. */
  margin: 8px 0px;
}
.label.no-wrap {
  white-space: normal;
}
.label > div {
  font-size: var(--t-meta);
  font-weight: 500;
  line-height: 18px;
  color: var(--ion-color-medium);
}
.label > span {
  display: block;
  line-height: 21px;
}
.label > span:empty:after {
  content:" ";
  white-space: pre;
}

.torrent {
  height:64px;
  border-bottom: 1px solid var(--ion-border-color);
  text-align:left;
}

.torrent > div {
  padding:5px;
  vertical-align: top;
}

.side {
  height:64px;
  width:50px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.side ion-icon {
  font-size:20px;
  margin: 18px 0px;
}

.middle {
  position:relative;
  display:inline-block;
  height:64px;
  width:calc(100% - 50px);
}

.name {
  font-size:1rem;
  line-height: 1.2rem;
  height: 38px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.details {
  font-size: 14px;
  color:var(--ion-color-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.details ion-icon {
  vertical-align: -2px;
}
</style>