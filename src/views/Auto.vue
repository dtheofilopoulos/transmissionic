<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="saveAndClose()" :disabled="busy || !loaded" :aria-label="T.save" :title="T.save">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <p class="rss-intro small">{{ T.intro }}</p>
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-if="loaded && !login" class="small ion-padding-horizontal rss-help">{{ T.needsLogin }}</p>
      <div v-if="loaded && (newlyFound.length || detectMsg)" class="ion-padding-horizontal rss-actions arr-test">
        <span class="small auto-test" :class="{ 'rss-err': detectErr }">{{ detectMsg || Locale.formatString(T.foundOnNas || 'Found on this NAS: {0}', newlyFound.map((f) => f.name).join(', ')) }}</span>
        <ion-button v-if="newlyFound.length" fill="clear" size="small" @click="detect()" :disabled="busy">{{ T.setUp || 'Set up' }}</ion-button>
      </div>

      <template v-if="loaded">
        <!-- Sorting -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.sorting }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.sortOn }}<p>{{ T.sortHelp }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.sort_on" :aria-label="T.sortOn"></ion-toggle>
          </ion-item>
          <ion-item v-for="(r, i) in cfg.sort" :key="'s'+i" class="auto-rule">
            <ion-input v-model="r.label" :placeholder="T.label" :aria-label="T.label" class="auto-label"></ion-input>
            <span class="auto-arrow" aria-hidden="true">→</span>
            <ion-input v-model="r.folder" placeholder="/volume1/video/Movies" :aria-label="T.folder"></ion-input>
            <ion-button slot="end" fill="clear" color="medium" @click="cfg.sort.splice(i, 1)" :aria-label="Locale.actions.delete">
              <ion-icon slot="icon-only" :icon="closeOutline"></ion-icon>
            </ion-button>
          </ion-item>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" size="small" @click="addSort()">
              <ion-icon slot="start" :ios="addOutline" :md="addOutline"></ion-icon>{{ T.addRule }}
            </ion-button>
          </div>
        </ion-list>

        <!-- Jellyfin -->
        <ion-list v-if="present('jellyfin')">
          <ion-list-header><ion-label>Jellyfin</ion-label></ion-list-header>
          <ion-item>
            <ion-label position="floating">{{ T.address }}</ion-label>
            <ion-input v-model="cfg.jellyfin_url" @ionInput="jellyMsg = ''; jellyErr = false" type="url" inputmode="url" placeholder="http://192.168.1.10:8096"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label position="floating">{{ T.apiKey }}</ion-label>
            <ion-input v-model="jellyKey" @ionInput="jellyMsg = ''; jellyErr = false" type="password" :placeholder="hasJellyKey ? masked('jellyfin') : T.jellyKeyHint" :aria-label="hasJellyKey ? savedLabel('jellyfin') : undefined" :title="hasJellyKey ? savedLabel('jellyfin') : undefined" autocomplete="new-password"></ion-input>
          </ion-item>
          <div class="ion-padding-horizontal rss-actions">
            <span class="small auto-test" :class="{ 'rss-err': jellyErr }">{{ jellyMsg }}</span>
            <ion-button fill="clear" size="small" @click="testJelly()" :disabled="busy || !cfg.jellyfin_url">{{ T.test }}</ion-button>
          </div>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.rescan }}<p>{{ T.rescanHelp }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.jellyfin_rescan" :aria-label="T.rescan"></ion-toggle>
          </ion-item>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.guard }}<p>{{ playing ? T.nowPlaying + ' ' + playing : T.guardHelp }}</p></ion-label>
            <ion-select slot="end" v-model="cfg.stream_guard" interface="popover" :aria-label="T.guard">
              <ion-select-option value="">{{ T.guardOff }}</ion-select-option>
              <ion-select-option value="slow">{{ T.guardSlow }}</ion-select-option>
              <ion-select-option value="pause">{{ T.guardPause }}</ion-select-option>
            </ion-select>
          </ion-item>
        </ion-list>

        <!-- Cleanup -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.cleanup }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.cleanupOn }}<p>{{ T.cleanupHelp }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.cleanup_on" :aria-label="T.cleanupOn"></ion-toggle>
          </ion-item>
          <div v-for="(r, i) in cfg.cleanup" :key="'c'+i" class="tr-rule">
            <div class="tr-row">
              <label class="tr-f wide"><span>{{ T.label }}</span><input v-model="r.label" :placeholder="T.anyLabel" autocomplete="off"></label>
              <ion-button fill="clear" color="medium" @click="cfg.cleanup.splice(i, 1)" :aria-label="Locale.actions.delete" class="tr-del">
                <ion-icon slot="icon-only" :icon="closeOutline"></ion-icon>
              </ion-button>
            </div>
            <div class="tr-row">
              <label class="tr-f"><span>{{ T.ratio }}</span><input v-model.number="r.ratio" type="number" inputmode="decimal" min="0" step="0.1"></label>
              <label class="tr-f"><span>{{ T.days }}</span><input v-model.number="r.days" type="number" inputmode="numeric" min="0"></label>
              <label class="tr-f wide2"><span>{{ T.whatGoes || 'What goes' }}</span>
                <select :value="cleanMode(r)" @change="setCleanMode(r, ($event.target as HTMLSelectElement).value)">
                  <option value="">{{ T.torrentOnly || 'Torrent only' }}</option>
                  <option value="files">{{ T.withFiles }}</option>
                  <option value="unlinked">{{ T.withFilesUnlinked || 'With files, once out of the library' }}</option>
                </select>
              </label>
            </div>
          </div>
          <p class="small ion-padding-horizontal rss-help">{{ T.cleanupRules }} {{ T.unlinkedHelp || '"Once out of the library" waits until your library no longer has its own hard link to the files.' }}</p>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" size="small" @click="cfg.cleanup.push({ label: '', ratio: 2, days: 0, delete_data: false })">
              <ion-icon slot="start" :ios="addOutline" :md="addOutline"></ion-icon>{{ T.addRule }}
            </ion-button>
            <ion-button fill="clear" size="small" @click="preview()" :disabled="busy || !cfg.cleanup.length">{{ T.preview }}</ion-button>
          </div>
          <ion-item v-if="has('orphans')" button detail @click="openTool('files')">
            <ion-label class="ion-text-wrap">{{ L.leftovers?.menu || 'Leftover files' }}<p>{{ L.leftovers?.short || 'Files in the download folders that no torrent uses' }}</p></ion-label>
          </ion-item>
          <template v-if="previewList">
            <p class="small ion-padding-horizontal rss-help">{{ previewList.length ? Locale.formatString(T.wouldRemove, previewList.length) : T.nothingToRemove }}</p>
            <ion-item v-for="t in previewList" :key="t.id" lines="none">
              <ion-label class="th-label"><div class="th-host">{{ t.name }}</div><div class="th-meta">{{ t.why }}{{ t.delete_data ? ' · ' + T.withFiles : '' }}{{ deadWhen(t) }}</div></ion-label>
            </ion-item>
          </template>
        </ion-list>

        <!-- Dead torrents -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.dead || 'Torrents the tracker no longer has' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.deadOn || 'Remove them' }}<p>{{ T.deadHelp || 'When every tracker says the torrent was deleted or is unregistered.' }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.dead_on" :aria-label="T.deadOn || 'Remove them'"></ion-toggle>
          </ion-item>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.deadData || 'With their files' }}<p>{{ T.deadDataHelp || 'Never when another torrent seeds the same files.' }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.dead_delete_data" :aria-label="T.deadData || 'With their files'"></ion-toggle>
          </ion-item>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" size="small" @click="deadPreview()" :disabled="busy">{{ T.preview }}</ion-button>
          </div>
          <template v-if="deadList">
            <p class="small ion-padding-horizontal rss-help">{{ deadList.length ? Locale.formatString(T.wouldRemove, deadList.length) : T.nothingToRemove }}</p>
            <ion-item v-for="t in deadList" :key="'d'+t.id" lines="none">
              <ion-label class="th-label"><div class="th-host ion-text-wrap">{{ t.name }}</div><div class="th-meta ion-text-wrap">{{ t.why }}{{ t.delete_data ? ' · ' + T.withFiles : '' }}{{ deadWhen(t) }}</div></ion-label>
            </ion-item>
          </template>
        </ion-list>

        <!-- Low disk space -->
        <ion-list v-if="has('disk-guard')">
          <ion-list-header><ion-label>{{ T.disk || 'Disk space' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.diskKeep || 'Keep free' }}<p>{{ T.diskHelp || 'Downloads pause when the download volume has less than this free, and start again by themselves when there is room. Seeding goes on.' }}</p></ion-label>
            <ion-select slot="end" v-model="cfg.disk_min_gb" interface="popover" :aria-label="T.diskKeep || 'Keep free'">
              <ion-select-option :value="0">{{ T.off || 'Off' }}</ion-select-option>
              <ion-select-option v-for="g in diskChoices" :key="g" :value="g">{{ g }} GB</ion-select-option>
            </ion-select>
          </ion-item>
        </ion-list>

        <!-- Stuck downloads -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.stalled || 'Stuck downloads' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.stallOn || 'Replace or report them' }}<p>{{ stallHelp }}</p></ion-label>
            <ion-toggle slot="end" v-model="cfg.stall_on" :aria-label="T.stallOn || 'Replace or report them'"></ion-toggle>
          </ion-item>
          <ion-item v-if="cfg.stall_on">
            <ion-label>{{ T.stallAfter || 'After' }}</ion-label>
            <ion-select slot="end" v-model="cfg.stall_hours" interface="popover" :aria-label="T.stallAfter || 'After'">
              <ion-select-option v-for="h in [2, 6, 12, 24, 48, 72]" :key="h" :value="h">{{ Locale.formatString(T.hours || '{0} hours', h) }}</ion-select-option>
            </ion-select>
          </ion-item>
        </ion-list>

        <!-- Tracker rules -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.trackerRules || 'Tracker rules' }}</ion-label></ion-list-header>
          <p class="small ion-padding-horizontal rss-help">{{ T.trackerHelp || "New torrents from a tracker get its label and seeding limits. Match: part of the tracker's address." }}</p>
          <div v-for="(r, i) in cfg.tracker_rules" :key="'t'+i" class="tr-rule">
            <div class="tr-row">
              <label class="tr-f wide"><span>{{ T.matchLabel || 'Tracker' }}</span><input v-model="r.match" :placeholder="T.match || 'tracker.example'" autocomplete="off"></label>
              <label class="tr-f wide"><span>{{ T.label }}</span><input v-model="r.label" autocomplete="off"></label>
              <ion-button fill="clear" color="medium" @click="cfg.tracker_rules.splice(i, 1)" :aria-label="Locale.actions.delete" class="tr-del">
                <ion-icon slot="icon-only" :icon="closeOutline"></ion-icon>
              </ion-button>
            </div>
            <div class="tr-row">
              <label class="tr-f"><span>{{ T.ratio }}</span><input v-model.number="r.ratio" type="number" inputmode="decimal" min="0" step="0.1"></label>
              <label class="tr-f"><span>{{ T.idleLabel || 'Idle (min)' }}</span><input v-model.number="r.idle_mins" type="number" inputmode="numeric" min="0"></label>
              <label class="tr-f"><span>{{ T.upLimitLabel || 'Upload (kB/s)' }}</span><input v-model.number="r.up_kbps" type="number" inputmode="numeric" min="0"></label>
            </div>
          </div>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" size="small" @click="cfg.tracker_rules.push({ match: '', label: '', ratio: 0, idle_mins: 0, up_kbps: 0 })">
              <ion-icon slot="start" :icon="addOutline"></ion-icon>{{ T.addRule }}
            </ion-button>
          </div>
        </ion-list>

        <!-- Search -->
        <ion-list v-if="present('prowlarr') || present('jackett')">
          <ion-list-header><ion-label>{{ T.search }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label>{{ T.searchWith }}</ion-label>
            <ion-select slot="end" v-model="cfg.search_kind" interface="popover" :aria-label="T.searchWith">
              <ion-select-option value="">{{ T.none }}</ion-select-option>
              <ion-select-option v-if="present('prowlarr')" value="prowlarr">Prowlarr</ion-select-option>
              <ion-select-option v-if="present('jackett')" value="jackett">Jackett</ion-select-option>
            </ion-select>
          </ion-item>
          <template v-if="cfg.search_kind">
            <ion-item>
              <ion-label position="floating">{{ T.address }}</ion-label>
              <ion-input v-model="cfg.search_url" type="url" inputmode="url" :placeholder="cfg.search_kind == 'prowlarr' ? 'http://192.168.1.10:9696' : 'http://192.168.1.10:9117'"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="floating">{{ T.apiKey }}</ion-label>
              <ion-input v-model="searchKey" type="password" :placeholder="hasSearchKey ? masked('search') : T.searchKeyHint" :aria-label="hasSearchKey ? savedLabel('search') : undefined" :title="hasSearchKey ? savedLabel('search') : undefined" autocomplete="new-password"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label class="ion-text-wrap">{{ T.crossSeed || 'Cross-seed' }}<p>{{ T.crossSeedHelp || 'Finished torrents are looked up on your other indexers; an identical release is added and seeded from the files already here, labelled cross-seed.' }}</p></ion-label>
              <ion-toggle slot="end" v-model="cfg.cross_seed" :aria-label="T.crossSeed || 'Cross-seed'"></ion-toggle>
            </ion-item>
          </template>
        </ion-list>

        <!-- Radarr & Sonarr -->
        <ion-list v-if="arrShown.length">
          <ion-list-header><ion-label>{{ arrShown.map((a) => a.name).join(' & ') }}</ion-label></ion-list-header>
          <p class="small ion-padding-horizontal rss-help">{{ arrHelp }}</p>
          <template v-for="a in arrShown" :key="a.app">
            <ion-item>
              <ion-label position="floating">{{ a.name }} · {{ T.address }}</ion-label>
              <ion-input v-model="cfg[a.app + '_url']" @ionInput="arr[a.app].msg = ''; arr[a.app].err = false" type="url" inputmode="url" :placeholder="a.placeholder"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="floating">{{ a.name }} · {{ T.apiKey }}</ion-label>
              <ion-input v-model="arrKey[a.app]" @ionInput="arr[a.app].msg = ''; arr[a.app].err = false" type="password" :placeholder="arrHasKey[a.app] ? masked(a.app) : T.arrKeyHint" :aria-label="arrHasKey[a.app] ? savedLabel(a.app) : undefined" :title="arrHasKey[a.app] ? savedLabel(a.app) : undefined" autocomplete="new-password"></ion-input>
            </ion-item>
            <div class="ion-padding-horizontal rss-actions arr-test">
              <span class="small auto-test" :class="{ 'rss-err': arr[a.app].err }">{{ arr[a.app].msg || (cfg[a.app + '_url'] && !arr[a.app].opts ? T.testFirst : '') }}</span>
              <ion-button fill="clear" size="small" @click="testArr(a.app)" :disabled="busy || !cfg[a.app + '_url']">{{ T.test }}</ion-button>
            </div>
            <template v-if="arr[a.app].opts">
              <ion-item>
                <ion-label>{{ T.profile }}</ion-label>
                <ion-select slot="end" v-model="cfg[a.app + '_profile']" interface="popover" :aria-label="a.name + ' ' + T.profile">
                  <ion-select-option :value="0">{{ T.firstOne }}</ion-select-option>
                  <ion-select-option v-for="p in arr[a.app].opts.profiles" :key="p.id" :value="p.id">{{ p.name }}</ion-select-option>
                </ion-select>
              </ion-item>
              <ion-item>
                <ion-label>{{ T.rootFolder }}</ion-label>
                <ion-select slot="end" v-model="cfg[a.app + '_root']" interface="popover" :aria-label="a.name + ' ' + T.rootFolder">
                  <ion-select-option value="">{{ T.firstOne }}</ion-select-option>
                  <ion-select-option v-for="r in arr[a.app].opts.roots" :key="r.path" :value="r.path">{{ r.path }}</ion-select-option>
                </ion-select>
              </ion-item>
            </template>
          </template>
        </ion-list>

        <!-- Privacy: only where the NAS can route Transmission's own lookups -->
        <ion-list v-if="Vpn.status?.user_route === 'on' || cfg.dns_filter">
          <ion-list-header><ion-label>{{ T.privacy || 'Lookups' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.dnsFilter || "Transmission's DNS" }}<p>{{ T.dnsHelp || "Where tracker names are looked up, through the VPN. AdGuard DNS also blocks ads, trackers and malware." }}</p></ion-label>
            <ion-select slot="end" v-model="cfg.dns_filter" interface="popover" :aria-label="T.dnsFilter || 'DNS'">
              <ion-select-option value="">NordVPN</ion-select-option>
              <ion-select-option value="adguard">AdGuard DNS</ion-select-option>
            </ion-select>
          </ion-item>
        </ion-list>

        <div v-if="missing.length && !manual" class="ion-padding-horizontal rss-actions arr-test">
          <span class="small auto-test">{{ T.elsewhere || 'A service on another computer?' }}</span>
          <ion-button fill="clear" size="small" @click="manual = true">{{ T.addByHand || 'Add by hand' }}</ion-button>
        </div>

        <!-- Removed by cleanup, to put back -->
        <ion-list v-if="removed.length">
          <ion-list-header><ion-label>{{ T.removedTitle || 'Removed in the last two weeks' }}</ion-label></ion-list-header>
          <ion-item v-for="r in removed" :key="'u'+r.hash" lines="none">
            <ion-label class="th-label"><div class="th-host ion-text-wrap">{{ r.name }}</div><div class="th-meta ion-text-wrap">{{ r.why }} · {{ when(r.at) }}{{ r.data_deleted ? ' · ' + (T.removedNoFiles || 'files deleted: it would download again') : '' }}</div></ion-label>
            <ion-button slot="end" fill="clear" size="small" @click="putBack(r)" :disabled="busy">{{ T.putBack || 'Put back' }}</ion-button>
          </ion-item>
        </ion-list>

        <!-- Activity -->
        <ion-list v-if="events.length">
          <ion-list-header><ion-label>{{ T.activity }}</ion-label></ion-list-header>
          <ion-item v-for="(e, i) in events" :key="'e'+i" lines="none">
            <span slot="start" :class="['th-dot', e.kind == 'error' ? 'fail' : 'ok']" aria-hidden="true"></span>
            <ion-label class="th-label"><div class="th-host ion-text-wrap">{{ e.text }}</div><div class="th-meta">{{ when(e.at) }}</div></ion-label>
          </ion-item>
        </ion-list>
      </template>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  alertController,
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
} from '@ionic/vue';
import { checkmarkOutline, checkmarkSharp, addOutline, addSharp, closeOutline, closeSharp } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils, closeOwn, ownModal, guardLeave } from '../services/Utils';
import { vpnRequest, Vpn, vpnHas } from "../services/Vpn";
import { Emitter } from "../services/Emitter";

export default defineComponent({
  components: {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
    IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
  },
  data() {
    return {
      cfg: { sort_on: false, sort: [], jellyfin_url: '', jellyfin_rescan: true, stream_guard: '', cleanup_on: false, cleanup: [], search_kind: '', search_url: '' } as any,
      loaded: false, busy: false, error: '', login: true,
      hasJellyKey: false, hasSearchKey: false, jellyKey: '', searchKey: '', clean: '', removed: [] as any[],
      jellyMsg: '', jellyErr: false, playing: '',
      events: [] as any[], previewList: null as any[] | null, deadList: null as any[] | null,
      detectMsg: '', detectErr: false, found: [] as any[], manual: false, hints: {} as Record<string, string>,
      arrApps: [
        { app: 'radarr', name: 'Radarr', placeholder: 'http://192.168.1.10:7878' },
        { app: 'sonarr', name: 'Sonarr', placeholder: 'http://192.168.1.10:8989' },
      ],
      arrKey: { radarr: '', sonarr: '' } as Record<string, string>,
      arrHasKey: { radarr: false, sonarr: false } as Record<string, boolean>,
      arr: { radarr: { msg: '', err: false, opts: null }, sonarr: { msg: '', err: false, opts: null } } as Record<string, any>,
    }
  },
  setup() {
    return { Locale, Vpn, checkmarkOutline, checkmarkSharp, addOutline, addSharp, closeOutline, closeSharp }
  },
  computed: {
    /** Sizes to choose from, with the saved one when it isn't among them. */
    diskChoices(): number[] {
      const base = [5, 10, 20, 50, 100, 200], cur = Number(this.cfg?.disk_min_gb) || 0;
      return cur > 0 && !base.includes(cur) ? [...base, cur].sort((a, b) => a - b) : base;
    },
    T(): Record<string, string> { return (Locale as any).auto || {}; },
    L(): any { return Locale as any; },
    /** Services found on the NAS that aren't set up yet. */
    newlyFound(): any[] { return this.found.filter((f: any) => !this.configured(f.app)); },
    arrShown(): any[] { return (this.arrApps as any[]).filter((a) => this.present(a.app)); },
    /** Services neither found nor set up (offered "by hand"). */
    missing(): string[] {
      const names: Record<string, string> = { jellyfin: 'Jellyfin', prowlarr: 'Prowlarr', jackett: 'Jackett', radarr: 'Radarr', sonarr: 'Sonarr' };
      return Object.keys(names).filter((k) => !this.present(k)).map((k) => names[k]);
    },
    arrHelp(): string {
      const n = this.arrShown.map((a: any) => a.name);
      return Locale.formatString(this.T.arrHelpOne || 'Search movies and shows from the Search page. What you pick is added to {0} and searched for right away; it sends the download to Transmission.', n.join(' ' + (this.T.or || 'or') + ' ')) as string;
    },
    stallHelp(): string {
      const n = (['radarr', 'sonarr'] as string[]).filter((a) => this.cfg[a + '_url']).map((a) => a == 'radarr' ? 'Radarr' : 'Sonarr');
      if (!n.length) return this.T.stallHelpPlain || 'No progress for this long: you get a notification.';
      return Locale.formatString(this.T.stallHelpArr || "No progress for this long: {0}'s downloads are swapped for another release (this one is blocklisted); others are reported.", n.join(' ' + (this.T.or || 'or') + ' ')) as string;
    },
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    this.load();
    guardLeave(this, () => this.mayLeave());
  },
  methods: {
    /** What is on the page compared with what was last loaded or saved. */
    dirty(): boolean {
      return !!this.clean && (JSON.stringify(this.cfg) != this.clean || !!this.jellyKey || !!this.searchKey || !!this.arrKey.radarr || !!this.arrKey.sonarr);
    },
    close() { ownModal(this)?.dismiss(); },
    /** Unsaved changes: Cancel (stay), Discard or Save (then close). */
    mayLeave(): Promise<boolean> {
      if (!this.dirty()) return Promise.resolve(true);
      return new Promise<boolean>((done) => {
        let saving = false; // "Save": the answer is the save's outcome, not the dialog closing
        alertController.create({
          message: (Locale as any).unsaved || 'Leave without saving your changes?',
          buttons: [
            { text: Locale.actions.cancel, role: 'cancel', handler: () => done(false) },
            { text: (Locale as any).discard || 'Discard', role: 'destructive', handler: () => done(true) },
            { text: this.T.save, handler: () => { saving = true; this.save().then(done, () => done(false)); } },
          ],
        }).then((a) => { a.onDidDismiss().then(() => { if (!saving) done(false); }); a.present(); });
      });
    },
    has(f: string): boolean { return vpnHas(f); },
    /** A saved key, shown by its last characters (typing replaces it). */
    masked(k: string): string { return '••••••••••••' + (this.hints[k] || ''); },
    /** The same, in words, for screen readers and the tooltip. */
    savedLabel(k: string): string { return this.T.keySaved + (this.hints[k] ? ' · …' + this.hints[k] : ''); },
    openTool(id: string) { Emitter.emit('open-tool', id); },
    configured(app: string): boolean {
      const c = this.cfg;
      return app == 'jellyfin' ? !!c.jellyfin_url : app == 'radarr' ? !!c.radarr_url : app == 'sonarr' ? !!c.sonarr_url : c.search_kind == app && !!c.search_url;
    },
    present(app: string): boolean {
      return this.manual || this.configured(app) || this.found.some((f: any) => f.app == app);
    },
    apply(v: any) {
      this.cfg = Object.assign({ sort: [], cleanup: [] }, v.config || {});
      this.cfg.sort = this.cfg.sort || [];
      this.cfg.cleanup = this.cfg.cleanup || [];
      this.cfg.tracker_rules = this.cfg.tracker_rules || [];
      this.cfg.stall_hours = this.cfg.stall_hours || 6;
      this.cfg.dns_filter = this.cfg.dns_filter || '';
      this.cfg.disk_min_gb = this.cfg.disk_min_gb || 0;
      this.hasJellyKey = !!v.jellyfin_key;
      this.hasSearchKey = !!v.search_key;
      this.hints = v.key_hints || {};
      this.arrHasKey = { radarr: !!v.radarr_key, sonarr: !!v.sonarr_key };
      this.cfg.radarr_profile = this.cfg.radarr_profile || 0; this.cfg.radarr_root = this.cfg.radarr_root || '';
      this.cfg.sonarr_profile = this.cfg.sonarr_profile || 0; this.cfg.sonarr_root = this.cfg.sonarr_root || '';
      this.login = !!v.login;
      this.events = v.events || [];
      this.error = v.error || '';
      this.playing = v.playing || '';
      this.loaded = true;
      // Compared on leaving; taken once the page's controls have settled.
      this.clean = '';
      this.$nextTick(() => { this.clean = JSON.stringify(this.cfg); });
    },
    async loadRemoved() {
      if (!this.has('undo-removed')) return;
      try { this.removed = (await vpnRequest('/vpn/auto/removed')).removed || []; } catch (e) { this.removed = []; }
    },
    /** A torrent that cleanup removed goes back into the list, where it was. */
    async putBack(r: any) {
      this.busy = true;
      try {
        await vpnRequest('/vpn/auto/removed/restore', { hash: r.hash }, 60000);
        Utils.responseToast(String(Locale.formatString(this.T.putBackDone || '{0} is back in the list', r.name)));
        Emitter.emit('refresh', false);
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      this.busy = false;
      this.loadRemoved();
    },
    async load() {
      try { this.apply(await vpnRequest('/vpn/auto')); }
      catch (e: any) { this.error = e?.message || String(e); return; }
      this.loadRemoved();
      try { this.found = (await vpnRequest('/vpn/auto/found', undefined, 30000)).found || []; } catch (e) { this.found = []; }
      // Fill the profile and folder lists of what's already set up.
      for (const a of ['radarr', 'sonarr']) {
        if (this.cfg[a + '_url'] && this.arrHasKey[a]) this.testArr(a, true);
      }
    },
    async testArr(app: string, quiet = false) {
      const st = this.arr[app];
      if (!quiet) { st.msg = ''; st.err = false; }
      try {
        const o = await vpnRequest('/vpn/arr/test', { app, url: this.cfg[app + '_url'], key: this.arrKey[app] }, 50000);
        st.opts = o; st.err = false;
        st.msg = Locale.formatString(this.T.connected, o.version) as string;
      } catch (e: any) {
        st.opts = null; st.msg = e?.message || String(e); st.err = true;
      }
    },
    addSort() {
      this.cfg.sort.push({ label: '', folder: '' });
    },
    when(iso: string) {
      return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    },
    async testJelly() {
      this.busy = true; this.jellyMsg = ''; this.jellyErr = false;
      try {
        const r = await vpnRequest('/vpn/auto/jellyfin-test', { url: this.cfg.jellyfin_url, key: this.jellyKey });
        this.jellyMsg = Locale.formatString(this.T.connected, r.server) as string;
      } catch (e: any) {
        this.jellyMsg = e?.message || String(e); this.jellyErr = true;
      } finally { this.busy = false; }
    },
    cleanMode(r: any) { return !r.delete_data ? '' : r.unlinked ? 'unlinked' : 'files'; },
    setCleanMode(r: any, v: any) { r.delete_data = v !== ''; r.unlinked = v === 'unlinked'; },
    /** When a dead torrent goes: after its day of waiting, or not while removal is on hold. */
    deadWhen(t: any): string {
      if (t.held) return ' · ' + (this.T.deadHeld || 'on hold: too many at once');
      if (t.wait_hours > 0) return ' · ' + String(Locale.formatString(this.T.deadWait || 'in {0} h', t.wait_hours));
      return '';
    },
    async deadPreview() {
      this.busy = true;
      try { this.deadList = (await vpnRequest('/vpn/auto/dead-preview', {}, 60000)).torrents || []; }
      catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      finally { this.busy = false; }
    },
    async detect() {
      this.busy = true; this.detectErr = false; this.detectMsg = this.T.detecting || 'Looking…';
      try {
        const r = await vpnRequest('/vpn/auto/detect', {}, 60000);
        const found = (r.found || []) as any[];
        this.found = found;
        this.apply(r.auto);
        const noKey = found.filter((f: any) => !f.key && f.app != 'jellyfin').map((f: any) => f.name);
        const jelly = found.some((f: any) => f.app == 'jellyfin') && !this.hasJellyKey;
        this.detectMsg = (noKey.length || jelly)
          ? Locale.formatString(this.T.pasteKeys || 'Set up. Paste the API key for: {0}', [...noKey, ...(jelly ? ['Jellyfin'] : [])].join(', ')) as string
          : (this.T.allSet || 'Set up, keys included.');
        for (const a of ['radarr', 'sonarr']) if (this.cfg[a + '_url'] && this.arrHasKey[a]) this.testArr(a, true);
      } catch (e: any) { this.detectMsg = e?.message || String(e); this.detectErr = true; }
      finally { this.busy = false; }
    },
    async preview() {
      this.busy = true;
      try {
        const rules = this.cfg.cleanup.map((r: any) => ({ ...r, ratio: Number(r.ratio) || 0, days: Number(r.days) || 0 }));
        this.previewList = (await vpnRequest('/vpn/auto/cleanup-preview', { rules })).torrents || [];
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally { this.busy = false; }
    },
    /** The tick: saved, then closed (it stays open when the save was refused). */
    async saveAndClose() { if (await this.save()) closeOwn(this); },
    async save(): Promise<boolean> {
      this.busy = true;
      try {
        const config = {
          ...this.cfg,
          sort: this.cfg.sort.filter((r: any) => r.label || r.folder),
          cleanup: this.cfg.cleanup.map((r: any) => ({ ...r, ratio: Number(r.ratio) || 0, days: Number(r.days) || 0 })),
          // A cleared box is "" and a decimal stays one: whole numbers where
          // the NAS expects them, or the save would be refused.
          tracker_rules: (this.cfg.tracker_rules || []).map((r: any) => ({
            ...r,
            ratio: Math.max(0, Number(r.ratio) || 0),
            idle_mins: Math.max(0, Math.round(Number(r.idle_mins) || 0)),
            up_kbps: Math.max(0, Math.round(Number(r.up_kbps) || 0)),
          })),
        };
        const body: any = { config };
        if (this.jellyKey) body.jellyfin_key = this.jellyKey;
        if (this.searchKey) body.search_key = this.searchKey;
        for (const a of ['radarr', 'sonarr']) {
          if (this.arrKey[a]) body[a + '_key'] = this.arrKey[a];
          if (!this.cfg[a + '_url']) { config[a + '_profile'] = 0; config[a + '_root'] = ''; }
        }
        this.apply(await vpnRequest('/vpn/auto/save', body));
        this.jellyKey = ''; this.searchKey = ''; this.arrKey = { radarr: '', sonarr: '' };
        Utils.responseToast(this.T.saved);
        return true;
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
        return false;
      } finally { this.busy = false; }
    },
  },
});
</script>
