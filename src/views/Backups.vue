<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="#" @click="close()"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ T.title || 'Backups' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button fill="clear" @click="saveAndClose()" :disabled="busy || !loaded" :aria-label="Locale.save" :title="Locale.save">
            <ion-icon slot="icon-only" :icon="checkmarkOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding" ref="content">
      <p class="small ion-padding-horizontal rss-help">{{ T.intro || "The NAS's settings for the VPN, RSS feeds and automation, with a copy of Transmission's own settings, saved to a folder on the NAS." }}</p>
      <ion-list>
        <ion-item>
          <ion-label position="stacked">{{ T.folder || 'Folder' }}</ion-label>
          <ion-input v-model="cfg.backup_dir" placeholder="/volume1/backup/transmission" autocomplete="off"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label>{{ T.every || 'Back up' }}</ion-label>
          <ion-select slot="end" v-model="cfg.backup_days" interface="popover" :aria-label="T.every || 'Back up'">
            <ion-select-option :value="0">{{ T.byHand || 'Only by hand' }}</ion-select-option>
            <ion-select-option :value="1">{{ T.daily || 'Every day' }}</ion-select-option>
            <ion-select-option :value="7">{{ T.weekly || 'Every week' }}</ion-select-option>
            <ion-select-option :value="30">{{ T.monthly || 'Every month' }}</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item>
          <ion-label>{{ T.keep || 'Keep' }}</ion-label>
          <ion-select slot="end" v-model="cfg.backup_keep" interface="popover" :aria-label="T.keep || 'Keep'">
            <ion-select-option v-for="n in [3, 5, 10, 30]" :key="n" :value="n">{{ Locale.formatString(T.newest || 'Newest {0}', n) }}</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item lines="none">
          <ion-label class="ion-text-wrap">{{ T.secrets || 'Include keys and logins' }}<p>{{ T.secretsHelp || 'The NordVPN token, API keys and logins. Such a backup can only be read by root on the NAS.' }}</p></ion-label>
          <ion-toggle slot="end" v-model="cfg.backup_secrets" :aria-label="T.secrets || 'Include keys and logins'"></ion-toggle>
        </ion-item>
      </ion-list>
      <div class="ion-padding-horizontal rss-actions">
        <ion-button fill="clear" size="small" @click="now()" :disabled="busy || !(saved.backup_dir || cfg.backup_dir)">{{ T.now || 'Back up now' }}</ion-button>
      </div>
      <ion-list v-if="backups.length">
        <ion-list-header><ion-label>{{ T.saved || 'Backups' }}</ion-label></ion-list-header>
        <ion-item v-for="b in backups" :key="b.name" lines="full">
          <ion-label class="th-label">
            <div class="th-host">{{ when(b.at) }}</div>
            <div class="th-meta">{{ size(b.size) }}<template v-if="b.secrets"> · {{ T.withKeys || 'with keys' }}</template></div>
          </ion-label>
          <ion-button slot="end" fill="clear" size="small" @click="restore(b)" :disabled="busy">{{ T.restore || 'Restore' }}</ion-button>
        </ion-item>
      </ion-list>
      <p v-if="error" class="small ion-padding-horizontal rss-err">{{ error }}</p>
    </ion-content>
  </ion-page>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  modalController, alertController, IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon,
  IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption,
} from '@ionic/vue';
import { checkmarkOutline } from 'ionicons/icons';
import { Locale } from "../services/Locale";
import { Utils, closeOwn } from '../services/Utils';
import { vpnRequest } from "../services/Vpn";

export default defineComponent({
  components: { IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonButton, IonIcon, IonContent, IonList, IonListHeader, IonItem, IonLabel, IonInput, IonToggle, IonSelect, IonSelectOption },
  data() { return { all: {} as any, cfg: { backup_dir: '', backup_days: 0, backup_keep: 10, backup_secrets: false } as any, saved: {} as any, backups: [] as any[], busy: false, error: '', loaded: false } },
  setup() { return { Locale, checkmarkOutline } },
  computed: { T(): Record<string, string> { return (Locale as any).backups || {}; } },
  mounted() { Utils.customScrollbar(this.$refs.content); this.load(); },
  methods: {
    close() { modalController.dismiss(); },
    size(b: number) { return Utils.formatBytes(b) || ''; },
    when(iso: string) { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); },
    apply(v: any) {
      this.all = v.config || {};
      this.cfg = { backup_dir: this.all.backup_dir || '', backup_days: this.all.backup_days || 0, backup_keep: this.all.backup_keep || 10, backup_secrets: !!this.all.backup_secrets };
      this.saved = { ...this.cfg };
      this.loaded = true;
    },
    async load() {
      try {
        this.apply(await vpnRequest('/vpn/auto'));
        this.backups = (await vpnRequest('/vpn/backups')).backups || [];
        this.error = '';
      } catch (e: any) { this.error = e?.message || String(e); }
    },
    /** The tick: saved, then closed (it stays open when the save was refused). */
    async saveAndClose() { if (await this.save()) closeOwn(this); },
    async save(): Promise<boolean> {
      // Never before the settings have been read: the backup settings are
      // saved together with the rest, which must not be sent empty.
      if (!this.loaded) return false;
      this.busy = true;
      let ok = false;
      try {
        this.apply(await vpnRequest('/vpn/auto/save', { config: { ...this.all, ...this.cfg } }));
        Utils.responseToast((Locale as any).auto?.saved || 'Saved');
        ok = true;
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      if (ok) { try { this.backups = (await vpnRequest('/vpn/backups')).backups || []; } catch (e) { /* the list again next time */ } }
      this.busy = false;
      return ok;
    },
    async now() {
      // Unsaved changes (a new folder, keys and logins switched on) are
      // saved first: the backup is made with the saved settings.
      const changed = ['backup_dir', 'backup_days', 'backup_keep', 'backup_secrets']
        .some((k) => String(this.cfg[k] ?? '').trim() != String(this.saved[k] ?? '').trim());
      if (changed && !await this.save()) return;
      this.busy = true;
      try {
        await vpnRequest('/vpn/backups/now', {}, 60000);
        this.backups = (await vpnRequest('/vpn/backups')).backups || [];
        Utils.responseToast(this.T.made || 'Backed up');
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      this.busy = false;
    },
    async restore(b: any) {
      const a = await alertController.create({
        header: this.T.restoreTitle || 'Restore this backup?',
        message: this.T.restoreMsg || "The VPN, RSS and automation settings go back to how they were then. Keys and logins not in the backup are kept. Transmission's own settings are not changed (the backup has a copy).",
        buttons: [Locale.actions.cancel, { text: this.T.restore || 'Restore', handler: () => { this.doRestore(b); } }],
      });
      a.present();
    },
    async doRestore(b: any) {
      this.busy = true;
      try {
        await vpnRequest('/vpn/backups/restore', { name: b.name }, 60000);
        Utils.responseToast(this.T.restored || 'Restored');
        this.load();
      } catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      this.busy = false;
    },
  },
});
</script>
