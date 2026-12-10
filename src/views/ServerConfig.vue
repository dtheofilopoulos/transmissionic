<template>
  <ion-header>
    <ion-toolbar>
      <ion-buttons slot="start">
        <ion-back-button defaultHref="#" @click="modalClose()"></ion-back-button>
      </ion-buttons>
      <ion-title>{{ Locale.serverConfig }}</ion-title>
      <ion-buttons slot="end">
        <ion-button @click="saveSettings()" fill="clear" :aria-label="Locale.save" :title="Locale.save">
          <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
        </ion-button>
      </ion-buttons>
    </ion-toolbar>
    <ion-toolbar>
      <ion-segment mode="md" ref="tabs" @ionChange="tabController.setTab($event.detail.value)" v-model="tabController.state.selectedTab" scrollable>
        <ion-segment-button :value="0" id="tab1">
          <ion-label>{{ Locale.download }}</ion-label>
        </ion-segment-button>
        <ion-segment-button :value="1" id="tab2">
          <ion-label>{{ Locale.limits }}</ion-label>
        </ion-segment-button>
        <ion-segment-button :value="2" id="tab3">
          <ion-label>{{ Locale.network }}</ion-label>
        </ion-segment-button>
      </ion-segment>
    </ion-toolbar>
  </ion-header>
  
  <div class="swiper" ref="swiper">
    <div class="swiper-wrapper">
      <!-- Download tab -->
      <div class="swiper-slide" role="tabpanel" aria-labelledby="tab1" :aria-hidden="tabController.state.selectedTab!=0">
        <ion-content class="ion-padding" ref="tab1">
          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.general }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label position="floating">{{ Locale.defaultDownloadDir }}</ion-label>
              <ion-input v-model="config['download-dir']"></ion-input>
            </ion-item>

            <ion-item>
              <ion-label position="floating">{{ Locale.cacheSize }} (M{{ Locale.units.byte }})</ion-label>
              <ion-input v-model.number="config['cache-size-mb']" type="number"></ion-input>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.startAddedTorrents }}</ion-label>
              <span class="swiper-no-swiping">
                <ion-toggle v-model="config['start-added-torrents']" slot="end" ></ion-toggle>
              </span>
            </ion-item>

            <ion-item v-if="config['trash-original-torrent-files']!==undefined">
              <ion-label class="ion-text-wrap">{{ Locale.trashTorrentFiles }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['trash-original-torrent-files']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item v-if="config['sequential_download']!==undefined">
              <ion-label class="ion-text-wrap">{{ Locale.sequentialDownloadDefault }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['sequential_download']"></ion-toggle>
              </span>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.queue }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.enabled }}</ion-label>
              <span class="swiper-no-swiping">
                <ion-toggle v-model="config['download-queue-enabled']" slot="end"></ion-toggle>
              </span>
            </ion-item>

            <ion-item :disabled="!config['download-queue-enabled']">
              <ion-label position="floating">{{ Locale.queueSize }}</ion-label>
              <ion-input v-model.number="config['download-queue-size']" type="number"></ion-input>
            </ion-item>

            <ion-item>
              <div class="left">
                <ion-label position="floating">
                  {{ Locale.stopWhenInactive }}
                </ion-label>
                <ion-input v-model.number="config['queue-stalled-minutes']" type="number" :disabled="!config['queue-stalled-enabled']"></ion-input>
              </div>
              
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['queue-stalled-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <template v-if="config['seed-queue-enabled']!==undefined">
              <ion-item>
                <ion-label>{{ Locale.seedQueue }}</ion-label>
                <span class="swiper-no-swiping" slot="end">
                  <ion-toggle v-model="config['seed-queue-enabled']"></ion-toggle>
                </span>
              </ion-item>

              <ion-item :disabled="!config['seed-queue-enabled']">
                <ion-label position="floating">{{ Locale.seedQueueSize }}</ion-label>
                <ion-input v-model.number="config['seed-queue-size']" type="number" min="1"></ion-input>
              </ion-item>
            </template>
          </ion-list>

          <ion-list v-if="config['default-trackers']!==undefined">
            <ion-list-header>
              <ion-label>
                {{ Locale.defaultTrackers }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-textarea
                v-model="config['default-trackers']"
                :auto-grow="true"
                rows="4"
                placeholder="udp://tracker.example.org:1337/announce"
                :aria-label="Locale.defaultTrackers">
              </ion-textarea>
            </ion-item>
            <p class="ion-padding-horizontal small">{{ Locale.defaultTrackersHelp }}</p>
          </ion-list>

          <ion-list v-if="config['script-torrent-done-enabled']!==undefined">
            <ion-list-header>
              <ion-label>
                {{ Locale.scripts }}
              </ion-label>
            </ion-list-header>

            <ion-item v-for="s in scriptSettings" :key="s.key">
              <div class="left">
                <ion-label position="floating">{{ s.label }}</ion-label>
                <ion-input v-model="config['script-torrent-'+s.key+'-filename']" :disabled="!config['script-torrent-'+s.key+'-enabled']" placeholder="/volume1/scripts/notify.sh"></ion-input>
              </div>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['script-torrent-'+s.key+'-enabled']"></ion-toggle>
              </span>
            </ion-item>
            <p class="ion-padding-horizontal small">{{ Locale.scriptsHelp }}</p>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.incompleteDownloads }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.addPartExt }}</ion-label>
              
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['rename-partial-files']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.useTempDir }}</ion-label>
              
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['incomplete-dir-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item :disabled="!config['incomplete-dir-enabled']">
              <ion-label position="floating">{{ Locale.tempDirPath }}</ion-label>
              <ion-input v-model="config['incomplete-dir']"></ion-input>
            </ion-item>
          </ion-list>

        </ion-content>

      </div>

      <!-- Limits tab -->
      <div class="swiper-slide" role="tabpanel" aria-labelledby="tab2" :aria-hidden="tabController.state.selectedTab!=1">
        <ion-content class="ion-padding" ref="tab2">

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.bandwidth }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <div class="left">
                <ion-label position="floating">
                  {{ Locale.downloadLimit }} ({{ speedUnit }})
                </ion-label>
                <ion-input v-model.number="config['speed-limit-down']" type="number" :disabled="!config['speed-limit-down-enabled']"></ion-input>
              </div>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['speed-limit-down-enabled']"></ion-toggle>
              </span>
            </ion-item>
            
            <ion-item>
              <div class="left">
                <ion-label position="floating">
                  {{ Locale.uploadLimit }} ({{ speedUnit }})
                </ion-label>
                <ion-input v-model.number="config['speed-limit-up']" type="number" :disabled="!config['speed-limit-up-enabled']"></ion-input>
              </div>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['speed-limit-up-enabled']"></ion-toggle>
              </span>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.altSpeed }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.enabled }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['alt-speed-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <ion-label position="floating">{{ Locale.downloadLimit }} ({{ speedUnit }})</ion-label>
              <ion-input v-model.number="config['alt-speed-down']" type="number"></ion-input>
            </ion-item>

            <ion-item>
              <ion-label position="floating">{{ Locale.uploadLimit }} ({{ speedUnit }})</ion-label>
              <ion-input v-model.number="config['alt-speed-up']" type="number"></ion-input>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.altSpeedScheduler }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.enabled }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['alt-speed-time-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item :disabled="!config['alt-speed-time-enabled']">
              <ion-label position="floating">{{ Locale.altSpeedBegin }}</ion-label>
              <ion-input type="time" v-model="altSpeedTimeBegin"/>
            </ion-item>

            <ion-item :disabled="!config['alt-speed-time-enabled']">
              <ion-label position="floating">{{ Locale.altSpeedEnd }}</ion-label>
              <ion-input type="time" v-model="altSpeedTimeEnd"/>
            </ion-item>

            <!-- Week at a glance: click a day to switch it; bars show exactly when
                 turtle mode runs (a window ending before it starts runs past midnight) -->
            <div :class="{ 'turtle-week':true, disabled: !config['alt-speed-time-enabled'] }" role="group" :aria-label="Locale.altSpeedDays">
              <div class="tw-label">{{ Locale.altSpeedDays }}</div>
              <div class="tw-row tw-hours" aria-hidden="true">
                <span class="tw-day-slot"></span>
                <div class="tw-track bare">
                  <span v-for="h in [0,6,12,18,24]" :key="h" class="tw-hour" :style="{ left: (h/24*100)+'%' }">{{ String(h).padStart(2,'0') }}</span>
                </div>
              </div>
              <div class="tw-row" v-for="(day, id) in weekDaysShort" :key="id">
                <button type="button" :class="{ 'tw-day':true, on: altSpeedTimeDay.includes(id) }"
                  :aria-pressed="altSpeedTimeDay.includes(id)" :title="getWeekDays[id]"
                  :disabled="!config['alt-speed-time-enabled']" @click="toggleAltDay(id)">{{ day }}</button>
                <div class="tw-track">
                  <span v-for="(seg, k) in turtleWeek[id]" :key="k" class="tw-seg"
                    :style="{ left: (seg[0]/1440*100)+'%', width: ((seg[1]-seg[0])/1440*100)+'%' }"></span>
                </div>
              </div>
            </div>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.seed }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <div class="left">
                <ion-label position="floating">
                  {{ Locale.seedRatioLimit }}
                </ion-label>
                <ion-input v-model.number="config.seedRatioLimit" type="number" :disabled="!config.seedRatioLimited"></ion-input>
              </div>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config.seedRatioLimited"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <div class="left">
                <ion-label position="floating">
                  {{ Locale.stopWhenInactive }}
                </ion-label>
                <ion-input v-model.number="config['idle-seeding-limit']" type="number" :disabled="!config['idle-seeding-limit-enabled']"></ion-input>
              </div>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['idle-seeding-limit-enabled']"></ion-toggle>
              </span>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ LocaleController.getForm("peer","other") }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label position="floating">
                {{ Locale.globalPeerLimit }}
              </ion-label>
              <ion-input v-model.number="config['peer-limit-global']" type="number"></ion-input>
            </ion-item>

            <ion-item>
              <ion-label position="floating">
                {{ Locale.peerLimitByTorrent }}
              </ion-label>
              <ion-input v-model.number="config['peer-limit-per-torrent']" type="number"></ion-input>
            </ion-item>
          </ion-list>

          <!-- Transmission 4.0+: named speed limits shared by the torrents in a group -->
          <ion-list v-if="groupsSupported">
            <ion-list-header>
              <ion-label>{{ Locale.bandwidthGroups }}</ion-label>
            </ion-list-header>
            <ion-item v-for="g in groups" :key="g.name" button :detail="false" @click="editGroup(g)">
              <ion-label>{{ g.name }}</ion-label>
              <span slot="end" class="group-limits">{{ groupSummary(g) }}</span>
            </ion-item>
            <ion-item button :detail="false" @click="editGroup()">
              <ion-label color="primary">{{ Locale.newGroup }}</ion-label>
            </ion-item>
            <p class="ion-padding-horizontal small">{{ Locale.bandwidthGroupsHelp }}</p>
          </ion-list>

        </ion-content>
      </div>

      <!-- Network tab -->
      <div class="swiper-slide" role="tabpanel" aria-labelledby="tab3" :aria-hidden="tabController.state.selectedTab!=2">
        <ion-content class="ion-padding" ref="tab3">
          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.general }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.encryption }}</ion-label>
              <ion-select v-model="config.encryption" :okText="Locale.ok" :cancelText="Locale.actions.cancel"> 
                <ion-select-option value="required">{{ Locale.required }}</ion-select-option>
                <ion-select-option value="preferred">{{ Locale.preferred }}</ion-select-option>
                <ion-select-option value="tolerated">{{ Locale.tolerated }}</ion-select-option>
              </ion-select>
            </ion-item>
          </ion-list>

          <ion-list v-if="config['anti-brute-force-enabled']!==undefined">
            <ion-list-header>
              <ion-label>
                {{ Locale.antiBruteForce }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label class="ion-text-wrap">{{ Locale.antiBruteForceDetail }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['anti-brute-force-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item :disabled="!config['anti-brute-force-enabled']">
              <ion-label position="floating">{{ Locale.antiBruteForceThreshold }}</ion-label>
              <ion-input v-model.number="config['anti-brute-force-threshold']" type="number" min="1"></ion-input>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.peerPort }}
              </ion-label>
            </ion-list-header>

            <ion-item :disabled="config['peer-port-random-on-start']">
              <ion-label position="floating">{{ Locale.port }}</ion-label>
              <ion-input v-model.number="config['peer-port']" type="number"></ion-input>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.randomPortOnStart }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['peer-port-random-on-start']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.portForwarding }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['port-forwarding-enabled']"></ion-toggle>
              </span>
            </ion-item>
            <p class="ion-padding-horizontal small port-hint" v-if="Vpn.status?.enabled">{{ Locale.vpn?.portForwardingHint }}</p>

            <div class="ion-padding small port-test">
              <ion-button size="default" :disabled="portTest.running" @click="testPort()">{{ portTest.running ? Locale.portTesting : Locale.testPort }}</ion-button>
              <div class="port-results" v-if="portTest.results.length>0">
                <span v-for="r in portTest.results" :key="r.proto" :class="['port-pill', r.state]" :title="r.message">
                  <i></i>{{ r.proto ? r.proto.replace('ipv','IPv') + ' · ' : '' }}{{ Locale['port_'+r.state] }}
                </span>
              </div>
              <p class="port-hint" v-if="portTestHint">{{ portTestHint }}</p>
            </div>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.protocols }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.DHT }} (DHT)</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['dht-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.LPD }} (LPD)</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['lpd-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item>
              <ion-label>{{ Locale.PEX }} (PEX)</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['pex-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <!-- Transmission 4.1+: one ordered list replaces the µTP and TCP switches -->
            <ion-item v-if="config['preferred_transports']!==undefined">
              <ion-label>{{ Locale.connections }}</ion-label>
              <ion-select v-model="transports" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
                <ion-select-option value="utp,tcp">{{ Locale.transportUtpTcp }}</ion-select-option>
                <ion-select-option value="tcp,utp">{{ Locale.transportTcpUtp }}</ion-select-option>
                <ion-select-option value="tcp">{{ Locale.transportTcp }}</ion-select-option>
                <ion-select-option value="utp">{{ Locale.transportUtp }}</ion-select-option>
              </ion-select>
            </ion-item>
            <p class="ion-padding-horizontal small port-hint warn" v-if="transports==='utp'">{{ Locale.utpOnlyHint }}</p>

            <!-- Older servers: µTP switch only (TCP is read-only before 4.1) -->
            <ion-item v-else>
              <ion-label>{{ Locale.UTP }} (µTP)</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['utp-enabled']"></ion-toggle>
              </span>
            </ion-item>
          </ion-list>

          <ion-list>
            <ion-list-header>
              <ion-label>
                {{ Locale.blocklist }}
              </ion-label>
            </ion-list-header>

            <ion-item>
              <ion-label>{{ Locale.enabled }}</ion-label>
              <span class="swiper-no-swiping" slot="end">
                <ion-toggle v-model="config['blocklist-enabled']"></ion-toggle>
              </span>
            </ion-item>

            <ion-item :disabled="!config['blocklist-enabled']">
              <ion-label position="floating">{{ Locale.blocklistUrl }}</ion-label>
              <ion-input v-model.number="config['blocklist-url']"></ion-input>
            </ion-item>

            
            <div class="ion-padding small">
              <ion-button size="default" @click="updateBlocklist()">{{ Locale.updateBlocklist }}</ion-button>
            </div>
          </ion-list>

        </ion-content>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { 
  modalController,
  loadingController,
  IonContent,
  IonHeader, 
  IonTitle, 
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonSegment,
  IonSegmentButton,
  IonList,
  IonIcon,
  IonButton,
  IonLabel,
  IonListHeader,
  IonItem,
  IonInput,
  IonToggle,
  IonSelect,
  IonSelectOption,
  IonTextarea
} from '@ionic/vue';
import {
  saveOutline,
  saveSharp,
  layersOutline,
  layersSharp,
  addOutline,
  addSharp,
  checkmarkOutline,
} from 'ionicons/icons';
import { alertController } from '@ionic/vue';
import TabController from '../services/TabController';
import { Vpn } from '../services/Vpn';
import { TransmissionRPC } from "../services/TransmissionRPC";
import { UserSettings } from "../services/UserSettings";
import { Utils } from "../services/Utils";
import { Locale } from "../services/Locale";
import { LocaleController } from "../services/LocaleController";
import { _ } from '../services/lodash';

export default defineComponent({
  name: 'Server configuration',
  components: { 
    IonContent, 
    IonHeader, 
    IonTitle, 
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonSegment,
    IonSegmentButton,
    IonList,
    IonIcon,
    IonButton,
    IonLabel,
    IonListHeader,
    IonItem,
    IonInput,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonTextarea
  },
  data() {
    return {
      config: _.clone(TransmissionRPC.sessionArguments),
      groups: [] as Array<Record<string,any>>,
      groupsSupported: TransmissionRPC.supportsGroups(),
      portTest: { running: false, results: [] as Array<Record<string,any>> },
    }
  },
  setup() {
    Utils.pushState();

    const tabController = new TabController();

    return {
      Vpn, 
      Locale,
      LocaleController,
      Utils,
      tabController,
      saveOutline,
      checkmarkOutline,
      saveSharp,
      layersOutline,
      layersSharp,
      addOutline,
      addSharp
    }
  },
  created() {
    if(UserSettings.state.useBits){
      // Bytes to bits
      this.config['alt-speed-up'] = this.config['alt-speed-up']*8;
      this.config['alt-speed-down'] = this.config['alt-speed-down']*8;
      this.config['speed-limit-up'] = this.config['speed-limit-up']*8;
      this.config['speed-limit-down'] = this.config['speed-limit-down']*8;
    }
  },
  unmounted() {
    this.tabController.destroy();
  },
  async mounted() {
    this.loadGroups();
    Utils.customScrollbar(this.$refs.tab1)
    Utils.customScrollbar(this.$refs.tab2)
    Utils.customScrollbar(this.$refs.tab3)
    
    this.tabController.init(this.$refs.swiper, this.$refs.tabs);
  },
  computed: {
    portTestHint(): string {
      const r = this.portTest.results;
      if (r.length === 0) return '';
      if (r.some((x: any) => x.state === 'open')) return '';
      if (Vpn.status?.enabled) return (Locale as any).vpn?.portHint || '';
      if (r.every((x: any) => x.state === 'failed')) return Locale.portTestFailedHint;
      if (this.transports === 'utp') return Locale.utpOnlyHint;
      return this.config['port-forwarding-enabled'] ? Locale.portClosedUpnpHint : Locale.portClosedHint;
    },
    scriptSettings(): Array<{key: string, label: string}> {
      const list = [
        { key: 'added', label: Locale.scriptAdded },
        { key: 'done', label: Locale.scriptDone },
        { key: 'done-seeding', label: Locale.scriptDoneSeeding },
      ];
      // Older servers lack some of these; show only what this one has
      return list.filter((s) => this.config['script-torrent-'+s.key+'-enabled'] !== undefined);
    },
    transports: {
      get(): string {
        return (this.config['preferred_transports'] || []).join(',');
      },
      set(value: string) {
        this.config['preferred_transports'] = value.split(',');
      }
    },
    speedUnit:() => {
      return 'K' + (UserSettings.state.useBits ? Locale.units.bit : Locale.units.byte) + Locale.units.perSecond
    },
    altSpeedTimeBegin: {
      get(): string {
        return this.minutesToHhmm(this.config['alt-speed-time-begin']);
      },
      set (value: string) {
        this.config['alt-speed-time-begin'] = this.HhmmToMinutes(value);
      }
    },
    altSpeedTimeEnd: {
      get(): string {
        return this.minutesToHhmm(this.config['alt-speed-time-end']);
      },
      set (value: string) {
        this.config['alt-speed-time-end'] = this.HhmmToMinutes(value);
      }
    },
    // Rows are Monday (0) to Sunday (6); Transmission's bits are
    // Sunday=1, Monday=2, Tuesday=4 ... Saturday=64.
    altSpeedTimeDay: {
      get(): Array<number> {
        const bits = this.config['alt-speed-time-day'] >>> 0;
        const days = [];
        for(let id = 0; id < 7; id++){
          if(bits & this.dayBit(id)) days.push(id);
        }
        return days;
      },
      set(value: Array<number>) {
        this.config['alt-speed-time-day'] = value.reduce((sum, id) => sum | this.dayBit(id), 0);
      }
    },
    // For each row (Mon..Sun), the minute ranges when turtle mode is on,
    // following Transmission's rule exactly.
    turtleWeek(): Array<Array<[number, number]>> {
      const rows: Array<Array<[number, number]>> = [[],[],[],[],[],[],[]];
      const begin = this.config['alt-speed-time-begin'] | 0, endRaw = this.config['alt-speed-time-end'] | 0;
      const end = endRaw > begin ? endRaw : endRaw + 1440;
      for(const id of this.altSpeedTimeDay){
        let from = id*1440 + begin;
        const to = id*1440 + end;
        while(from < to){
          const dayStart = Math.floor(from/1440)*1440;
          const stop = Math.min(to, dayStart + 1440);
          rows[(dayStart/1440) % 7].push([from - dayStart, stop - dayStart]);
          from = stop;
        }
      }
      return rows;
    },
    weekDaysShort(): Array<string> {
      const locale = UserSettings.getLanguage();
      const d = new Date(Date.UTC(2017, 0, 2)); // a Monday
      const out = [];
      for(let i = 0; i < 7; i++){
        const name = d.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }).replace(".", "");
        out.push(name.substring(0,1).toUpperCase() + name.substring(1));
        d.setUTCDate(d.getUTCDate() + 1);
      }
      return out;
    },
    getWeekDays(){
      const locale = UserSettings.getLanguage();
      const baseDate = new Date(Date.UTC(2017, 0, 2));
      const weekDays = [];
      for(let i = 0; i < 7; i++)
      {
        const day = baseDate.toLocaleDateString(locale, { weekday: 'long' })
          .split(' ')
          .map(w => w.substring(0,1).toUpperCase()+w.substring(1))
          .join(' ')
        weekDays.push(day);
        baseDate.setDate(baseDate.getDate() + 1);       
      }
      return weekDays;
    }
  },
  methods: {
    dayBit(id: number): number {
      return id==6 ? 1 : 1 << (id+1);
    },
    toggleAltDay(id: number) {
      const days = this.altSpeedTimeDay;
      this.altSpeedTimeDay = days.includes(id) ? days.filter((d: number) => d!==id) : [...days, id];
    },
    async loadGroups() {
      if(this.groupsSupported){
        this.groups = await TransmissionRPC.getGroups();
      }
    },
    // Server limits are kB/s; shown in bits when the "bits" setting is on
    toShown(kBps: number): number {
      return UserSettings.state.useBits ? kBps*8 : kBps;
    },
    fromShown(v: number): number {
      return UserSettings.state.useBits ? Math.round(v/8) : Math.round(v);
    },
    groupSummary(g: Record<string,any>): string {
      const part = (on: boolean, v: number, arrow: string) => arrow + " " + (on ? this.toShown(v) + " " + this.speedUnit : "∞");
      return part(g['speed-limit-down-enabled'], g['speed-limit-down'], "↓") + "  ·  " + part(g['speed-limit-up-enabled'], g['speed-limit-up'], "↑");
    },
    async editGroup(g?: Record<string,any>) {
      const shown = (on: boolean, v: number) => on ? String(this.toShown(v)) : "";
      const alert = await alertController.create({
        header: g ? g.name : Locale.newGroup,
        message: Locale.groupLimitsHint,
        inputs: [
          ...(g ? [] : [{ name: "name", type: "text" as const, placeholder: Locale.name }]),
          { name: "down", type: "number" as const, min: 0, placeholder: `${Locale.downloadLimit} (${this.speedUnit})`, value: g ? shown(g['speed-limit-down-enabled'], g['speed-limit-down']) : "" },
          { name: "up", type: "number" as const, min: 0, placeholder: `${Locale.uploadLimit} (${this.speedUnit})`, value: g ? shown(g['speed-limit-up-enabled'], g['speed-limit-up']) : "" },
        ],
        buttons: [
          { text: Locale.actions.cancel, role: "cancel" },
          { text: Locale.ok, handler: (data: Record<string,any>) => {
            const name = g ? g.name : String(data.name || "").trim();
            if(!name) return false;
            const down = String(data.down ?? "").trim(), up = String(data.up ?? "").trim();
            TransmissionRPC.setGroup({
              name,
              honorsSessionLimits: g ? g.honorsSessionLimits : true,
              "speed-limit-down-enabled": down!=="",
              "speed-limit-down": down!=="" ? this.fromShown(Number(down)) : 0,
              "speed-limit-up-enabled": up!=="",
              "speed-limit-up": up!=="" ? this.fromShown(Number(up)) : 0,
            })
              .then((r) => { Utils.responseToast(r.result); this.loadGroups(); })
              .catch((e) => Utils.responseToast(e?.message || "error"));
          }}
        ]
      });
      await alert.present();
    },
    modalClose () {
      modalController.dismiss();
    },
    minutesToHhmm(minutes: number) {
      const hours = Math.floor(minutes/60);
      const min = minutes%60;
      return `${hours.toString().padStart(2,'0')}:${min.toString().padStart(2,'0')}`;
    },
    HhmmToMinutes(hhmm: string) {
      const parts = hhmm.split(':');
      return parseInt(parts[0])*60 + parseInt(parts[1]);
    },
    async updateBlocklist() {
      const loading = await loadingController.create({});
      await loading.present();
      await TransmissionRPC.rpcCall("blocklist-update")
        .then((response) => {
          const size = response.arguments['blocklist-size'].toLocaleString(UserSettings.getLanguage());
          Utils.responseToast(Locale.formatString(Locale.blocklistSize,size).toString());
        })
        .catch((error) => {
          Utils.responseToast(error.message);
        })
      loading.dismiss();
    },
    async testPort() {
      this.portTest.running = true;
      this.portTest.results = [];
      try {
        // Test what's in the form, not what was last saved: apply port changes first.
        const keys = ['peer-port','peer-port-random-on-start','port-forwarding-enabled'];
        const changed: Record<string,any> = {};
        for (const k of keys) {
          if (this.config[k] !== undefined && !_.isEqual(this.config[k], TransmissionRPC.sessionArguments[k])) changed[k] = this.config[k];
        }
        if (Object.keys(changed).length > 0) {
          await TransmissionRPC.setSession(changed);
          // Give UPnP / NAT-PMP a moment to open the port on the router.
          if (this.config['port-forwarding-enabled']) await new Promise((r) => setTimeout(r, 5000));
        }

        const one = async (proto?: string) => {
          try {
            const res = await TransmissionRPC.rpcCall("port-test", proto ? { ip_protocol: proto } : {});
            const a = res.arguments || {};
            return { proto: proto || a.ip_protocol, state: (a['port-is-open'] ?? a.port_is_open) ? 'open' : 'closed', message: '' };
          } catch (e: any) {
            return { proto, state: 'failed', message: e?.message || '' };
          }
        };
        // Transmission 4.1 can test IPv4 and IPv6 separately; older versions test whichever the NAS uses.
        this.portTest.results = TransmissionRPC.supportsSequential()
          ? await Promise.all([one('ipv4'), one('ipv6')])
          : [await one()];
      } finally {
        this.portTest.running = false;
      }
    },
    async saveSettings() {
      const loading = await loadingController.create({});
      await loading.present();

      const tmpArgs = _.clone(this.config)
      const args: Record<string,any>={};

      if(UserSettings.state.useBits){
        // Bits to bytes
        tmpArgs['alt-speed-up'] = Math.round(tmpArgs['alt-speed-up']/8);
        tmpArgs['alt-speed-down'] = Math.round(tmpArgs['alt-speed-down']/8);
        tmpArgs['speed-limit-up'] = Math.round(tmpArgs['speed-limit-up']/8);
        tmpArgs['speed-limit-down'] = Math.round(tmpArgs['speed-limit-down']/8);
      }

      for(const key in tmpArgs){
        if(!_.isEqual(tmpArgs[key],TransmissionRPC.sessionArguments[key])){
          args[key]=tmpArgs[key];
        }
      }
      
      // The spinner always goes away, also when the save didn't get through.
      try {
        const response = await TransmissionRPC.setSession(args);
        Utils.responseToast(response.result);
        if (response.result == "success") this.modalClose(); // the tick saves and closes
      } catch (e: any) {
        Utils.responseToast(e?.message || '');
      } finally {
        loading.dismiss();
      }
    }
    
  },
});
</script>

<style scoped>
.small {
  font-size: var(--t-meta);
  opacity: 0.8;
}

.port-test.small {
  opacity: 1;
}
.port-results {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  margin-top: var(--s3);
}
.port-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  height: 28px;
  padding: 0 var(--s3);
  border-radius: var(--r-pill);
  border: 1px solid var(--app-hairline);
  font-size: var(--t-meta);
}
.port-pill i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ion-color-medium);
}
.port-pill.open i { background: var(--ion-color-success); }
.port-pill.closed i { background: var(--ion-color-danger); }
.port-hint.warn {
  color: var(--text-warn);
  margin: 0 0 var(--s3);
}
.port-hint {
  margin: var(--s3) 0 0;
  color: var(--ion-color-medium);
  line-height: 1.45;
  max-width: 60ch;
}

ion-content {
  text-align: initial;
}

.left {
  /* Label above field, in normal flow so the row takes its height from it
     (it used to be absolutely positioned and overflowed the row). */
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
}

div[slot="start"]{
  max-width: calc(100% - 68px);
  margin-inline-end:0px;
}
</style>
