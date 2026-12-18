<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="back()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ editing ? (isNew ? T.newFeed : editing.name || T.feed) : T.title }}</ion-title>
        <ion-buttons slot="end">
          <template v-if="editing">
            <ion-button fill="clear" v-if="!isNew" @click="remove()" :aria-label="Locale.actions.delete" :title="Locale.actions.delete">
              <ion-icon slot="icon-only" :icon="trashOutline"></ion-icon>
            </ion-button>
            <ion-button fill="clear" @click="save()" :disabled="busy" :aria-label="T.save" :title="T.save">
              <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
            </ion-button>
          </template>
          <ion-button v-else fill="clear" @click="checkNow()" :disabled="busy || !feeds.length" :aria-label="T.checkNow" :title="T.checkNow">
            <ion-icon slot="icon-only" :icon="refreshOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding" ref="content">
      <!-- Feed list -->
      <template v-if="!editing">
        <p class="rss-intro small">{{ T.intro }}</p>

        <ion-list v-if="feeds.length">
          <!-- The row opens the feed; the switch beside it pauses it (not nested in the row's button) -->
          <ion-item v-for="f in feeds" :key="f.id" class="rss-row">
            <span slot="start" :class="['th-dot', dot(f)]" aria-hidden="true"></span>
            <ion-label class="th-label rss-open" role="button" tabindex="0" @click="edit(f)" @keydown.enter.prevent="edit(f)" @keydown.space.prevent="edit(f)">
              <div class="th-host">{{ f.name }}</div>
              <div class="th-meta" :class="{ 'rss-err': state(f).error }">{{ meta(f) }}</div>
            </ion-label>
            <ion-toggle slot="end" :checked="f.enabled" @ionChange="toggle(f, $event.detail.checked, $event.target)" :aria-label="(f.enabled ? T.pause : T.resume) + ': ' + f.name"></ion-toggle>
          </ion-item>
        </ion-list>
        <p v-else-if="loaded" class="ion-padding-horizontal small">{{ T.none }}</p>

        <div class="ion-padding-horizontal rss-actions">
          <ion-button fill="outline" @click="add()" :disabled="!loaded">
            <ion-icon slot="start" :ios="addOutline" :md="addOutline"></ion-icon>
            {{ T.addFeed }}
          </ion-button>
          <!-- The feeds and their rules to a file, and back (another NAS, a backup) -->
          <ion-button fill="clear" @click="exportFeeds()" :disabled="!loaded || !feeds.length">
            <ion-icon slot="start" :ios="shareOutline" :md="shareOutline"></ion-icon>
            {{ T.export || 'Export' }}
          </ion-button>
          <ion-button fill="clear" @click="($refs.importFile as HTMLInputElement).click()" :disabled="!loaded || busy">
            <ion-icon slot="start" :ios="downloadOutline" :md="downloadOutline"></ion-icon>
            {{ T.import || 'Import' }}
          </ion-button>
          <input ref="importFile" type="file" accept=".json,application/json" hidden @change="importFeeds($event)">
        </div>

        <ion-list>
          <ion-list-header><ion-label>{{ T.loginTitle }}</ion-label></ion-list-header>
          <ion-item lines="none" class="rss-login-state">
            <ion-icon slot="start" :ios="login ? lockClosedOutline : lockOpenOutline" :md="login ? lockClosedOutline : lockOpenOutline" :color="login ? 'success' : 'medium'"></ion-icon>
            <ion-label class="ion-text-wrap small">{{ login ? T.loginSaved : T.loginNone }}</ion-label>
            <ion-button slot="end" fill="clear" size="small" v-if="!askLogin" @click="askLogin = true">{{ login ? T.change : T.enter }}</ion-button>
          </ion-item>
          <template v-if="askLogin">
            <ion-item>
              <ion-label position="floating">{{ Locale.username }}</ion-label>
              <ion-input v-model="user" autocomplete="username"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="floating">{{ Locale.password }}</ion-label>
              <ion-input v-model="pass" type="password" autocomplete="current-password" @keyup.enter="saveLogin()"></ion-input>
            </ion-item>
            <div class="ion-padding-horizontal rss-actions">
              <ion-button fill="clear" @click="askLogin = false; pass = ''">{{ Locale.actions.cancel }}</ion-button>
              <ion-button fill="clear" color="danger" v-if="login" @click="forgetLogin()" :disabled="busy">{{ T.forget }}</ion-button>
              <ion-button @click="saveLogin()" :disabled="busy || (!user && !pass)">{{ T.save }}</ion-button>
            </div>
          </template>
        </ion-list>
      </template>

      <!-- One feed -->
      <template v-else>
        <ion-list>
          <ion-item>
            <ion-label position="floating">{{ T.address }}</ion-label>
            <ion-input v-model="editing.url" type="url" inputmode="url" placeholder="https://" @ionBlur="autoPreview()"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label position="floating">{{ Locale.name }}</ion-label>
            <ion-input v-model="editing.name"></ion-input>
          </ion-item>
        </ion-list>

        <ion-list>
          <ion-list-header><ion-label>{{ T.rules }}</ion-label></ion-list-header>
          <ion-item>
            <ion-label position="floating">{{ T.include }}</ion-label>
            <ion-input v-model="editing.include" :placeholder="T.includeHint" @ionInput="rematch()"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label position="floating">{{ T.exclude }}</ion-label>
            <ion-input v-model="editing.exclude" :placeholder="T.excludeHint" @ionInput="rematch()"></ion-input>
          </ion-item>
          <p class="small ion-padding-horizontal rss-help">{{ T.rulesHelp }}</p>
          <ion-item>
            <ion-label position="floating">{{ T.folder }}</ion-label>
            <ion-input v-model="editing.download_dir" :placeholder="defaultDir"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label>{{ T.every }}</ion-label>
            <ion-select v-model="editing.interval" interface="popover" slot="end">
              <ion-select-option v-for="m in intervals" :key="m" :value="m">{{ every(m) }}</ion-select-option>
            </ion-select>
          </ion-item>
        </ion-list>

        <ion-list>
          <ion-list-header>
            <ion-label>{{ T.preview }}</ion-label>
            <ion-button fill="clear" size="small" @click="preview()" :disabled="busy || !editing.url">{{ T.load }}</ion-button>
          </ion-list-header>
          <p v-if="previewError" class="small ion-padding-horizontal rss-err">{{ previewError }}</p>
          <p v-else-if="items === null" class="small ion-padding-horizontal rss-help">{{ T.previewHint }}</p>
          <template v-else>
            <p class="small ion-padding-horizontal rss-help">{{ Locale.formatString(T.matchCount, matches, items.length) }}</p>
            <ion-item v-for="(it, i) in items" :key="i" :class="{ 'rss-miss': !it.match }">
              <ion-icon slot="start" :icon="it.match ? checkmarkCircle : ellipseOutline" :color="it.match ? 'success' : 'medium'"></ion-icon>
              <ion-label class="th-label">
                <div class="th-host" :title="it.title">{{ it.title }}</div>
                <div class="th-meta" v-if="it.date">{{ ago(it.date) }}</div>
              </ion-label>
            </ion-item>
          </template>
        </ion-list>
        <p class="small ion-padding-horizontal rss-help" v-if="isNew">{{ T.onlyNew }}</p>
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
import {
  refreshOutline, refreshSharp, trashOutline, trashSharp, checkmarkOutline, checkmarkSharp, addOutline, addSharp,
  lockClosedOutline, lockClosedSharp, lockOpenOutline, lockOpenSharp, checkmarkCircle, ellipseOutline,
  shareOutline, downloadOutline,
} from 'ionicons/icons';
import { TransmissionRPC } from "../services/TransmissionRPC";
import { Locale } from "../services/Locale";
import { Utils, ownModal, guardLeave } from "../services/Utils";
import { vpnRequest } from "../services/Vpn";

interface Feed {
  id: string; name: string; url: string; include: string; exclude: string;
  download_dir: string; interval: number; enabled: boolean;
}
interface FeedState { checked?: string; error?: string; items: number; added: number; last_added?: string; last_added_at?: string }
interface Item { title: string; link: string; date?: string; match: boolean }

const INTERVALS = [5, 15, 30, 60, 180, 360, 1440];

function hostOf(url: string): string {
  try { return new URL(url).hostname; } catch (e) { return url.slice(0, 40); }
}

// Plain text in an alert's message (which takes HTML)
function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10) || 'f' + Date.now().toString(36);
}

// Mirrors the helper's matching, so the preview follows the rules as you type.
function matcher(rule: string, any: boolean): ((t: string) => boolean) | null {
  rule = (rule || '').trim();
  if (!rule) return null;
  if (rule.length > 2 && rule.startsWith('/') && rule.endsWith('/')) {
    try {
      const re = new RegExp(rule.slice(1, -1), 'i');
      return (t) => re.test(t);
    } catch (e) {
      return () => false;
    }
  }
  const words = rule.toLowerCase().split(/\s+/);
  return (t) => {
    t = t.toLowerCase();
    return any ? words.some((w) => t.includes(w)) : words.every((w) => t.includes(w));
  };
}

export default defineComponent({
  components: {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
    IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
  },
  data() {
    return {
      feeds: [] as Feed[],
      states: {} as Record<string, FeedState>,
      login: false,
      loaded: false,
      busy: false,
      editing: null as Feed | null,
      isNew: false, editingClean: '',
      items: null as Item[] | null,
      previewError: '',
      previewedUrl: '',
      askLogin: false,
      user: ((TransmissionRPC as any).options?.auth?.username || '') as string,
      pass: '',
      intervals: INTERVALS,
      timer: 0 as any,
    }
  },
  setup() {
    return {
      Locale, refreshOutline, refreshSharp, trashOutline, trashSharp, checkmarkOutline, checkmarkSharp, addOutline, addSharp,
      lockClosedOutline, lockClosedSharp, lockOpenOutline, lockOpenSharp, checkmarkCircle, ellipseOutline,
      shareOutline, downloadOutline,
    }
  },
  computed: {
    T(): Record<string, string> {
      return (Locale as any).rss || {};
    },
    defaultDir(): string {
      return TransmissionRPC.sessionArguments?.['download-dir'] || '/volume1/downloads';
    },
    matches(): number {
      return (this.items || []).filter((i) => i.match).length;
    },
  },
  mounted() {
    Utils.customScrollbar(this.$refs.content);
    this.load();
    this.timer = setInterval(() => { if (!this.editing && !document.hidden) this.load(true); }, 15000);
    guardLeave(this, () => this.mayLeave());
  },
  unmounted() {
    clearInterval(this.timer);
  },
  methods: {
    async load(quiet = false) {
      try {
        const r = await vpnRequest('/vpn/rss');
        this.feeds = (r.feeds || []).map((f: any) => ({ include: '', exclude: '', download_dir: '', ...f }));
        this.states = r.state || {};
        this.login = !!r.login;
        this.loaded = true;
      } catch (e: any) {
        if (!quiet) Utils.responseToast(e?.message || String(e));
      }
    },
    state(f: Feed): FeedState {
      return this.states[f.id] || { items: 0, added: 0 };
    },
    dot(f: Feed): string {
      const s = this.state(f);
      if (!f.enabled) return 'wait';
      return s.error ? 'fail' : s.checked ? 'ok' : 'wait';
    },
    meta(f: Feed): string {
      const s = this.state(f);
      if (s.error) return s.error;
      if (!f.enabled) return this.T.paused;
      const parts: string[] = [];
      if (s.checked) parts.push(Locale.formatString(this.T.checked, this.ago(s.checked)) as string);
      else parts.push(this.T.notChecked);
      if (s.added) parts.push(Locale.formatString(this.T.added, s.added) as string);
      if (s.last_added) parts.push(s.last_added);
      return parts.join(' · ');
    },
    ago(iso: string): string {
      const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
      const V = (Locale as any).vpn || {};
      if (s < 60) return this.T.justNow;
      // "{0} ago" / "πριν από {0}": the word order is the language's own
      const say = (n: string) => String(Locale.formatString((Locale as any).ago || '{0} ago', n));
      if (s < 3600) return say(Math.floor(s / 60) + ' ' + (V.unitMinute || 'min'));
      if (s < 86400) return say(Math.floor(s / 3600) + ' ' + (V.unitHour || 'h'));
      return new Date(iso).toLocaleDateString();
    },
    every(m: number): string {
      const V = (Locale as any).vpn || {};
      return m < 60 ? m + ' ' + (V.unitMinute || 'min') : m < 1440 ? (m / 60) + ' ' + (V.unitHour || 'h') : '1 ' + (V.unitDay || 'd');
    },
    async push(feeds: Feed[]): Promise<boolean> {
      this.busy = true;
      try {
        await vpnRequest('/vpn/rss/feeds', { feeds });
        await this.load(true);
        return true;
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
        return false;
      } finally {
        this.busy = false;
      }
    },
    // The feeds and their rules as a file. Their addresses can hold a
    // private tracker's key, so the file is to be kept private (said once).
    async exportFeeds() {
      // Said before the file goes anywhere (a share sheet sends it at once)
      const alert = await alertController.create({
        header: this.T.export || 'Export',
        message: this.T.exportPrivate || 'The feed addresses can include your tracker key: keep the file private.',
        buttons: [
          { text: Locale.actions.cancel, role: 'cancel' },
          { text: this.T.export || 'Export', handler: () => { this.saveFeeds(); } },
        ],
      });
      await alert.present();
    },
    async saveFeeds() {
      const data = {
        app: 'transmissionic-rss', version: 1, exported: new Date().toISOString(),
        feeds: this.feeds.map(({ name, url, include, exclude, download_dir, interval, enabled }) =>
          ({ name, url, include, exclude, download_dir, interval, enabled })),
      };
      const name = 'rss-feeds-' + new Date().toISOString().slice(0, 10) + '.json';
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const file = new File([blob], name, { type: 'application/json' });
      try {
        // iPhone: the share sheet (Save to Files, AirDrop…)
        if ((navigator as any).canShare?.({ files: [file] })) {
          await (navigator as any).share({ files: [file], title: name });
        } else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = name;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError') Utils.responseToast(e?.message || String(e));
      }
    },
    // Feeds from such a file are added to these (one whose address is
    // already here is skipped), and saved after a yes.
    async importFeeds(ev: Event) {
      const input = ev.target as HTMLInputElement;
      const f = input.files && input.files[0];
      input.value = '';
      if (!f) return;
      let list: any[] = [];
      try {
        if (f.size > 512 * 1024) throw new Error('big');
        const j = JSON.parse(await f.text());
        list = Array.isArray(j) ? j : Array.isArray(j?.feeds) ? j.feeds : [];
      } catch (e) {
        Utils.responseToast(this.T.importBad || 'That file isn\u2019t a list of feeds.');
        return;
      }
      const have = new Set(this.feeds.map((x) => x.url.trim().toLowerCase()));
      const add: Feed[] = [];
      for (const x of list) {
        if (!x || typeof x.url !== 'string' || !/^https?:\/\//i.test(x.url.trim())) continue;
        const url = x.url.trim();
        if (have.has(url.toLowerCase())) continue;
        have.add(url.toLowerCase());
        const interval = INTERVALS.includes(Number(x.interval)) ? Number(x.interval) : 15;
        add.push({
          id: newId(), name: (String(x.name || '').trim() || hostOf(url)).slice(0, 100), url,
          include: String(x.include || '').slice(0, 500), exclude: String(x.exclude || '').slice(0, 500),
          // A full path, without .. (otherwise the default folder)
          download_dir: typeof x.download_dir === 'string' && x.download_dir.startsWith('/')
            && !x.download_dir.split('/').includes('..') ? x.download_dir : '',
          interval, enabled: x.enabled !== false,
        });
      }
      if (!add.length) {
        Utils.responseToast(list.length ? (this.T.importNone || 'All of those feeds are here already.') : (this.T.importBad || 'That file isn\u2019t a list of feeds.'));
        return;
      }
      if (this.feeds.length + add.length > 100) {
        Utils.responseToast(this.T.importTooMany || '100 feeds at most: remove some first.');
        return;
      }
      const alert = await alertController.create({
        header: this.T.importTitle || 'Import feeds',
        message: Locale.formatString(this.T.importConfirm || 'Add these feeds ({0})? The ones switched on start checking straight away.', add.length) as string
          + ' ' + add.slice(0, 10).map((x) => esc(x.name + ' (' + hostOf(x.url) + ')' + (x.enabled ? '' : ' – ' + (this.T.off || 'off')))).join(', ')
          + (add.length > 10 ? ', …' : ''),
        buttons: [
          { text: Locale.actions.cancel, role: 'cancel' },
          { text: this.T.import || 'Import', handler: () => { this.push([...this.feeds, ...add]); } },
        ],
      });
      await alert.present();
    },
    async toggle(f: Feed, on: boolean, el?: any) {
      if (f.enabled === on) return;
      const next = this.feeds.map((x) => x.id === f.id ? { ...x, enabled: on } : x);
      // Not saved: the switch goes back to what is really set.
      if (!await this.push(next)) { f.enabled = !on; if (el) el.checked = !on; }
    },
    add() {
      this.editing = { id: newId(), name: '', url: '', include: '', exclude: '', download_dir: '', interval: 15, enabled: true };
      this.isNew = true;
      this.editingClean = JSON.stringify(this.editing);
      this.items = null;
      this.previewError = '';
      this.previewedUrl = '';
    },
    edit(f: Feed) {
      this.editing = { ...f };
      this.editingClean = JSON.stringify(this.editing);
      this.isNew = false;
      this.items = null;
      this.previewError = '';
      this.previewedUrl = '';
      this.preview();
    },
    async back() {
      if (this.editing) {
        if (!await this.mayLeave()) return;
        this.editing = null;
        this.load(true);
      } else {
        ownModal(this)?.dismiss(undefined, 'handler');
      }
    },
    /** A feed being edited with changes: Cancel (stay) or Discard. */
    mayLeave(): Promise<boolean> {
      if (!this.editing || JSON.stringify(this.editing) == this.editingClean) return Promise.resolve(true);
      return new Promise<boolean>((done) => {
        alertController.create({
          message: (Locale as any).unsaved || 'Leave without saving your changes?',
          buttons: [
            { text: Locale.actions.cancel, role: 'cancel', handler: () => done(false) },
            { text: (Locale as any).discard || 'Discard', role: 'destructive', handler: () => done(true) },
          ],
        }).then((a) => { a.onDidDismiss().then(() => done(false)); a.present(); });
      });
    },
    autoPreview() {
      if (this.editing?.url && this.editing.url !== this.previewedUrl) this.preview();
    },
    async preview() {
      const f = this.editing;
      if (!f?.url) return;
      this.previewedUrl = f.url;
      this.previewError = '';
      this.busy = true;
      try {
        const r = await vpnRequest('/vpn/rss/preview', { ...f, id: 'preview' }, 40000);
        this.items = r.items || [];
        this.rematch();
      } catch (e: any) {
        this.items = null;
        this.previewError = e?.message || String(e);
      } finally {
        this.busy = false;
      }
    },
    rematch() {
      if (!this.items || !this.editing) return;
      const inc = matcher(this.editing.include, false);
      const exc = matcher(this.editing.exclude, true);
      this.items = this.items.map((it) => ({ ...it, match: !!it.link && (!exc || !exc(it.title)) && (!inc || inc(it.title)) }));
    },
    async save() {
      const f = this.editing;
      if (!f) return;
      f.url = (f.url || '').trim();
      f.download_dir = (f.download_dir || '').trim();
      if (!f.name.trim()) {
        try { f.name = new URL(f.url).hostname; } catch (e) { /* the helper explains */ }
      }
      const next = this.isNew ? [...this.feeds, f] : this.feeds.map((x) => x.id === f.id ? f : x);
      if (await this.push(next)) this.editing = null;
    },
    async remove() {
      const f = this.editing;
      if (!f) return;
      const alert = await alertController.create({
        header: this.T.removeTitle,
        message: Locale.formatString(this.T.removeConfirm, f.name) as string,
        buttons: [
          { text: Locale.actions.cancel, role: 'cancel' },
          {
            text: Locale.actions.delete, role: 'destructive', handler: async () => {
              if (await this.push(this.feeds.filter((x) => x.id !== f.id))) this.editing = null;
            }
          },
        ],
      });
      await alert.present();
    },
    async checkNow() {
      this.busy = true;
      try {
        await vpnRequest('/vpn/rss/check', {});
        await new Promise((r) => setTimeout(r, 2500));
        await this.load(true);
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally {
        this.busy = false;
      }
    },
    async saveLogin() {
      this.busy = true;
      try {
        await vpnRequest('/vpn/rss/login', { username: this.user, password: this.pass }, 20000);
        this.pass = '';
        this.askLogin = false;
        await this.load(true);
        Utils.responseToast(this.T.loginOk);
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally {
        this.busy = false;
      }
    },
    async forgetLogin() {
      this.busy = true;
      try {
        await vpnRequest('/vpn/rss/login', { username: '', password: '' });
        this.askLogin = false;
        this.pass = '';
        await this.load(true);
      } catch (e: any) {
        Utils.responseToast(e?.message || String(e));
      } finally {
        this.busy = false;
      }
    },
  },
});
</script>
