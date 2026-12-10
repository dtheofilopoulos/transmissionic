<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="save()" :disabled="busy || !loaded" :aria-label="T.save" :title="T.save">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <p class="rss-intro small">{{ T.intro }}</p>
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
      <p v-if="loaded && !login" class="small ion-padding-horizontal rss-help">{{ T.needsLogin }}</p>
      <div v-if="loaded" class="ion-padding-horizontal rss-actions arr-test">
        <span class="small auto-test" :class="{ 'rss-err': detectErr }">{{ detectMsg || T.detectHelp || 'Prowlarr, Jackett, Radarr, Sonarr and Jellyfin on this NAS can be found and set up for you.' }}</span>
        <ion-button fill="clear" size="small" @click="detect()" :disabled="busy">{{ T.detect || 'Find automatically' }}</ion-button>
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
              <ion-icon slot="start" :ios="addOutline" :md="addSharp"></ion-icon>{{ T.addRule }}
            </ion-button>
          </div>
        </ion-list>

        <!-- Jellyfin -->
        <ion-list>
          <ion-list-header><ion-label>Jellyfin</ion-label></ion-list-header>
          <ion-item>
            <ion-label position="floating">{{ T.address }}</ion-label>
            <ion-input v-model="cfg.jellyfin_url" @ionInput="jellyMsg = ''; jellyErr = false" type="url" inputmode="url" placeholder="http://10.27.27.100:8096"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label position="floating">{{ T.apiKey }}</ion-label>
            <ion-input v-model="jellyKey" @ionInput="jellyMsg = ''; jellyErr = false" type="password" :placeholder="hasJellyKey ? T.keySaved : T.jellyKeyHint" autocomplete="off"></ion-input>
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
          <ion-item v-for="(r, i) in cfg.cleanup" :key="'c'+i" class="auto-rule auto-clean">
            <ion-input v-model="r.label" :placeholder="T.anyLabel" :aria-label="T.label" class="auto-label"></ion-input>
            <ion-input v-model.number="r.ratio" type="number" inputmode="decimal" min="0" step="0.1" :placeholder="T.ratio" :aria-label="T.ratio" class="auto-num"></ion-input>
            <ion-input v-model.number="r.days" type="number" inputmode="numeric" min="0" :placeholder="T.days" :aria-label="T.days" class="auto-num"></ion-input>
            <ion-select :value="cleanMode(r)" @ionChange="setCleanMode(r, $event.detail.value)" interface="popover" :aria-label="T.whatGoes || 'What goes'" class="auto-mode">
              <ion-select-option value="">{{ T.torrentOnly || 'Torrent only' }}</ion-select-option>
              <ion-select-option value="files">{{ T.withFiles }}</ion-select-option>
              <ion-select-option value="unlinked">{{ T.withFilesUnlinked || 'With files, once out of the library' }}</ion-select-option>
            </ion-select>
            <ion-button slot="end" fill="clear" color="medium" @click="cfg.cleanup.splice(i, 1)" :aria-label="Locale.actions.delete">
              <ion-icon slot="icon-only" :icon="closeOutline"></ion-icon>
            </ion-button>
          </ion-item>
          <p class="small ion-padding-horizontal rss-help">{{ T.cleanupRules }} {{ T.unlinkedHelp || '"Once out of the library" waits until Radarr, Sonarr or Jellyfin no longer has its own hard link to the files.' }}</p>
          <div class="ion-padding-horizontal rss-actions">
            <ion-button fill="clear" size="small" @click="cfg.cleanup.push({ label: '', ratio: 2, days: 0, delete_data: false })">
              <ion-icon slot="start" :ios="addOutline" :md="addSharp"></ion-icon>{{ T.addRule }}
            </ion-button>
            <ion-button fill="clear" size="small" @click="preview()" :disabled="busy || !cfg.cleanup.length">{{ T.preview }}</ion-button>
          </div>
          <template v-if="previewList">
            <p class="small ion-padding-horizontal rss-help">{{ previewList.length ? Locale.formatString(T.wouldRemove, previewList.length) : T.nothingToRemove }}</p>
            <ion-item v-for="t in previewList" :key="t.id" lines="none">
              <ion-label class="th-label"><div class="th-host">{{ t.name }}</div><div class="th-meta">{{ t.why }}{{ t.delete_data ? ' · ' + T.withFiles : '' }}</div></ion-label>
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
              <ion-label class="th-label"><div class="th-host ion-text-wrap">{{ t.name }}</div><div class="th-meta ion-text-wrap">{{ t.why }}{{ t.delete_data ? ' · ' + T.withFiles : '' }}</div></ion-label>
            </ion-item>
          </template>
        </ion-list>

        <!-- Stuck downloads -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.stalled || 'Stuck downloads' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.stallOn || 'Replace or report them' }}<p>{{ T.stallHelp || "No progress for this long: Radarr or Sonarr's downloads are swapped for another release (this one is blocklisted); others are reported." }}</p></ion-label>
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
        <ion-list>
          <ion-list-header><ion-label>{{ T.search }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label>{{ T.searchWith }}</ion-label>
            <ion-select slot="end" v-model="cfg.search_kind" interface="popover" :aria-label="T.searchWith">
              <ion-select-option value="">{{ T.none }}</ion-select-option>
              <ion-select-option value="prowlarr">Prowlarr</ion-select-option>
              <ion-select-option value="jackett">Jackett</ion-select-option>
            </ion-select>
          </ion-item>
          <template v-if="cfg.search_kind">
            <ion-item>
              <ion-label position="floating">{{ T.address }}</ion-label>
              <ion-input v-model="cfg.search_url" type="url" inputmode="url" :placeholder="cfg.search_kind == 'prowlarr' ? 'http://10.27.27.100:9696' : 'http://10.27.27.100:9117'"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="floating">{{ T.apiKey }}</ion-label>
              <ion-input v-model="searchKey" type="password" :placeholder="hasSearchKey ? T.keySaved : T.searchKeyHint" autocomplete="off"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label class="ion-text-wrap">{{ T.crossSeed || 'Cross-seed' }}<p>{{ T.crossSeedHelp || 'Finished torrents are looked up on your other indexers; an identical release is added and seeded from the files already here, labelled cross-seed.' }}</p></ion-label>
              <ion-toggle slot="end" v-model="cfg.cross_seed" :aria-label="T.crossSeed || 'Cross-seed'"></ion-toggle>
            </ion-item>
          </template>
        </ion-list>

        <!-- Radarr & Sonarr -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.arr }}</ion-label></ion-list-header>
          <p class="small ion-padding-horizontal rss-help">{{ T.arrHelp }}</p>
          <template v-for="a in arrApps" :key="a.app">
            <ion-item>
              <ion-label position="floating">{{ a.name }} · {{ T.address }}</ion-label>
              <ion-input v-model="cfg[a.app + '_url']" @ionInput="arr[a.app].msg = ''; arr[a.app].err = false" type="url" inputmode="url" :placeholder="a.placeholder"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="floating">{{ a.name }} · {{ T.apiKey }}</ion-label>
              <ion-input v-model="arrKey[a.app]" @ionInput="arr[a.app].msg = ''; arr[a.app].err = false" type="password" :placeholder="arrHasKey[a.app] ? T.keySaved : T.arrKeyHint" autocomplete="off"></ion-input>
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

        <!-- Privacy -->
        <ion-list>
          <ion-list-header><ion-label>{{ T.privacy || 'Lookups' }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label class="ion-text-wrap">{{ T.dnsFilter || "Transmission's DNS" }}<p>{{ T.dnsHelp || "Where tracker names are looked up, through the VPN. AdGuard DNS also blocks ads, trackers and malware. Needs routing by user, which some NAS models can't do." }}</p></ion-label>
            <ion-select slot="end" v-model="cfg.dns_filter" interface="popover" :aria-label="T.dnsFilter || 'DNS'">
              <ion-select-option value="">NordVPN</ion-select-option>
              <ion-select-option value="adguard">AdGuard DNS</ion-select-option>
            </ion-select>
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
  modalController,
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
} from '@ionic/vue';
import { checkmarkOutline, checkmarkSharp, addOutline, addSharp, closeOutline, closeSharp } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils } from "../services/Utils";
import { vpnRequest } from "../services/Vpn";

export default defineComponent({
  components: {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
    IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
  },
  data() {
    return {
      cfg: { sort_on: false, sort: [], jellyfin_url: '', jellyfin_rescan: true, stream_guard: '', cleanup_on: false, cleanup: [], search_kind: '', search_url: '' } as any,
      loaded: false, busy: false, error: '', login: true,
      hasJellyKey: false, hasSearchKey: false, jellyKey: '', searchKey: '',
      jellyMsg: '', jellyErr: false, playing: '',
      events: [] as any[], previewList: null as any[] | null, deadList: null as any[] | null,
      detectMsg: '', detectErr: false,
      arrApps: [
        { app: 'radarr', name: 'Radarr', placeholder: 'http://10.27.27.100:7878' },
        { app: 'sonarr', name: 'Sonarr', placeholder: 'http://10.27.27.100:8989' },
      ],
      arrKey: { radarr: '', sonarr: '' } as Record<string, string>,
      arrHasKey: { radarr: false, sonarr: false } as Record<string, boolean>,
      arr: { radarr: { msg: '', err: false, opts: null }, sonarr: { msg: '', err: false, opts: null } } as Record<string, any>,
    }
  },
  setup() {
    return { Locale, checkmarkOutline, checkmarkSharp, addOutline, addSharp, closeOutline, closeSharp }
  },
  computed: {
    T(): Record<string, string> { return (Locale as any).auto || {}; },
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    this.load();
  },
  methods: {
    close() { modalController.dismiss(); },
    apply(v: any) {
      this.cfg = Object.assign({ sort: [], cleanup: [] }, v.config || {});
      this.cfg.sort = this.cfg.sort || [];
      this.cfg.cleanup = this.cfg.cleanup || [];
      this.cfg.tracker_rules = this.cfg.tracker_rules || [];
      this.cfg.stall_hours = this.cfg.stall_hours || 6;
      this.cfg.dns_filter = this.cfg.dns_filter || '';
      this.hasJellyKey = !!v.jellyfin_key;
      this.hasSearchKey = !!v.search_key;
      this.arrHasKey = { radarr: !!v.radarr_key, sonarr: !!v.sonarr_key };
      this.cfg.radarr_profile = this.cfg.radarr_profile || 0; this.cfg.radarr_root = this.cfg.radarr_root || '';
      this.cfg.sonarr_profile = this.cfg.sonarr_profile || 0; this.cfg.sonarr_root = this.cfg.sonarr_root || '';
      this.login = !!v.login;
      this.events = v.events || [];
      this.error = v.error || '';
      this.playing = v.playing || '';
      this.loaded = true;
    },
    async load() {
      try { this.apply(await vpnRequest('/vpn/auto')); }
      catch (e: any) { this.error = e?.message || String(e); return; }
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
        if (!found.length) { this.detectMsg = this.T.detectNone || 'Nothing found on this NAS.'; return; }
        this.detectMsg = found.map((f: any) => f.name + (f.key ? '' : ' (' + (this.T.needsKey || 'paste its API key') + ')')).join(' · ');
        this.apply(r.auto);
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
    async save() {
      this.busy = true;
      try {
        const config = {
          ...this.cfg,
          sort: this.cfg.sort.filter((r: any) => r.label || r.folder),
          cleanup: this.cfg.cleanup.map((r: any) => ({ ...r, ratio: Number(r.ratio) || 0, days: Number(r.days) || 0 })),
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
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally { this.busy = false; }
    },
  },
});
</script>
