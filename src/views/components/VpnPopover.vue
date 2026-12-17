<template>
  <div id="vpn">
    <div class="head">
      <span class="title">{{ t.title }}</span>
      <span class="status">
        <span :class="['pill', state]" :title="stateLabel"><i></i><span class="pill-text">{{ stateLabel }}</span></span>
        <!-- Health: a single icon, green when everything is fine; tap for the checks -->
        <button v-if="health" type="button" class="health-btn" :class="health.ok ? 'ok' : 'bad'"
          :aria-expanded="healthOpen ? 'true' : 'false'" :aria-label="healthLabel" :title="healthLabel"
          @click="healthOpen = !healthOpen">
          <ion-icon :icon="health.ok ? checkmarkCircle : alertCircle" aria-hidden="true"></ion-icon>
        </button>
      </span>
    </div>

    <!-- Only a problem takes a line: what's wrong and what to do -->
    <div v-if="health && !health.ok && !healthOpen" class="health-problem">
      {{ checkText(firstProblem) }}<small v-if="firstProblem.fix"> {{ checkFix(firstProblem) }}</small>
    </div>
    <ul v-if="health && healthOpen" class="health-list">
      <li v-for="c in health.checks" :key="c.id" :class="c.ok ? 'ok' : 'bad'">
        <span class="mark" aria-hidden="true">{{ c.ok ? '✓' : '✗' }}</span>
        <span><span class="visually-hidden">{{ c.ok ? (t.leakPass || 'fine') : (t.leakFail || 'problem') }}: </span>{{ checkText(c) }}<small v-if="!c.ok && c.fix"> {{ checkFix(c) }}</small></span>
      </li>
    </ul>

    <ion-list lines="full">
      <ion-item>
        <ion-label>{{ t.useVpn }}</ion-label>
        <ion-toggle slot="end" :checked="vpnWanted()" :disabled="!Vpn.controllable || busy || !!Vpn.pending"
          @ionChange="toggle($event)" :aria-label="t.useVpn"></ion-toggle>
      </ion-item>
      <ion-item v-if="Vpn.controllable">
        <ion-label>{{ t.fastestServer }}</ion-label>
        <ion-toggle slot="end" :checked="fastest" :disabled="busy || !!Vpn.pending"
          @ionChange="fastestToggle($event)" :aria-label="t.fastestServer"></ion-toggle>
      </ion-item>
      <ion-item v-if="!Vpn.controllable || !fastest">
        <ion-label>{{ t.country }}</ion-label>
        <ion-select v-if="Vpn.controllable" slot="end" interface="popover" :value="s?.country || undefined"
          :placeholder="t.chooseCountry" :disabled="busy || !!Vpn.pending" @ionChange="country($event)" :aria-label="t.country">
          <ion-select-option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</ion-select-option>
        </ion-select>
        <span v-else slot="end" class="value">{{ countryName }}</span>
      </ion-item>
      <ion-item>
        <ion-label>{{ t.server }}</ion-label>
        <span slot="end" class="value">{{ serverText }}</span>
      </ion-item>
      <template v-if="Vpn.controllable && vpnHas('latency')">
        <ion-item button :detail="false" @click="testServers()" :disabled="testing || !!Vpn.pending">
          <ion-label>{{ s?.server_pinned ? (t.chosenServer || 'Chosen server') : (t.chooseServer || 'Choose a server') }}</ion-label>
          <span slot="end" class="value">{{ testing ? (t.testing || 'Measuring…') : (s?.server_pinned ? s.server_pinned.split('.')[0] : (t.testServers || 'Test speeds')) }}</span>
        </ion-item>
        <template v-if="tested">
          <ion-item v-for="x in tested" :key="x.host" button :detail="false" @click="pin(x.host)" class="srv-row" :class="{ on: x.host == s?.server_pinned }">
            <ion-label class="srv-name">{{ x.host.split('.')[0] }}<span class="srv-city">{{ (x.city || '').split(',')[0] }} · {{ x.load }}%</span></ion-label>
            <span slot="end" class="value" :class="msClass(x.ms)">{{ x.ms ? x.ms + ' ms' : (t.noAnswer || 'no answer') }}</span>
          </ion-item>
          <ion-item button :detail="false" @click="pin('')" class="srv-row" :class="{ on: !s?.server_pinned }">
            <ion-label>{{ t.autoServer || 'Automatic (best at each connection)' }}</ion-label>
          </ion-item>
        </template>
      </template>
      <ion-item v-if="uptime">
        <ion-label>{{ t.connectedFor }}</ion-label>
        <span slot="end" class="value">{{ uptime }}</span>
      </ion-item>
      <ion-item v-if="uptime">
        <ion-label>{{ t.throughVpn }}</ion-label>
        <span slot="end" class="value">↓ {{ size(s.rx_bytes) }}&ensp;↑ {{ size(s.tx_bytes) }}</span>
      </ion-item>
      <ion-item>
        <ion-label>{{ t.address }}</ion-label>
        <span slot="end" class="value">{{ s?.exit_ip || '–' }}</span>
      </ion-item>
      <ion-item>
        <ion-label>{{ t.transmission }}</ion-label>
        <span slot="end" class="value">{{ trText }}</span>
      </ion-item>
      <template v-if="Vpn.controllable && vpnHas('leak-test') && s?.enabled">
        <ion-item button :detail="false" @click="leakTest()" :disabled="leaking">
          <ion-label>{{ t.leakTest || 'Check for leaks' }}</ion-label>
          <span slot="end" class="value" :class="leak ? (leak.ok ? 'srv-good' : 'leak-bad') : ''">{{ leaking ? (t.leakRunning || 'Checking…') : (leak ? (leak.ok ? (leak.unknown ? (t.leakUnknown || 'Fine, address not checked') : (t.leakOk || 'No leaks found')) : (t.leakBad || 'Problem found')) : (t.leakRun || 'Run')) }}</span>
        </ion-item>
        <template v-if="leak">
          <ion-item v-for="c in leak.checks" :key="c.id" class="srv-row leak-row" lines="none">
            <ion-label class="ion-text-wrap">{{ t['leak_' + c.id] || c.id }}<p v-if="!c.ok || c.id == 'address'">{{ c.detail }}</p></ion-label>
            <span slot="end" class="value" :class="c.ok ? 'srv-good' : 'leak-bad'" :aria-label="c.ok ? (t.leakPass || 'fine') : (t.leakFail || 'problem')">{{ c.ok ? '✓' : '✗' }}</span>
          </ion-item>
        </template>
      </template>
    </ion-list>

    <p class="note bad" v-if="Vpn.stale">{{ t.stale }}</p>
    <p class="note bad" v-else-if="s?.error && s?.enabled && !Vpn.pending">{{ s.error }}</p>
    <p class="note warn" v-if="s?.transmission?.notice && s?.enabled">{{ s.transmission.notice }}</p>
    <p class="note" v-if="!Vpn.controllable">{{ readOnly }}</p>

  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { IonList, IonItem, IonLabel, IonToggle, IonSelect, IonSelectOption, IonIcon } from '@ionic/vue';
import { checkmarkCircle, alertCircle } from 'ionicons/icons';
import { Locale } from '../../services/Locale';
import { Utils } from '../../services/Utils';
import { Vpn, vpnCountries, vpnState, vpnWanted, setVpnEnabled, setVpnCountry, loadVpnCountries, vpnHas, vpnRequest } from '../../services/Vpn';

/** A country's flag from its two letters (GR → 🇬🇷), followed by a space. */
function flag(cc?: string): string {
  if (!cc || !/^[A-Z]{2}$/.test(cc)) return '';
  return String.fromCodePoint(...[...cc].map((c) => 0x1F1A5 + c.charCodeAt(0))) + ' ';
}

export default defineComponent({
  name: 'VpnPopover',
  components: { IonList, IonItem, IonLabel, IonToggle, IonSelect, IonSelectOption, IonIcon },
  data() {
    // picking: Fastest server switched off, waiting for a country to be chosen
    return { busy: false, picking: false, now: Date.now(), clock: 0 as any, testing: false, tested: null as any[] | null, leaking: false, leak: null as any, health: null as any, healthOpen: false, checkmarkCircle, alertCircle };
  },
  setup() {
    return { Vpn, Locale, vpnWanted, vpnHas };
  },
  computed: {
    t(): Record<string, string> {
      return (Locale as any).vpn || {};
    },
    /** Changes when the VPN is switched or (dis)connects: the health line follows. */
    vpnState(): string {
      const st: any = Vpn.status || {};
      return [st.enabled, st.secure, st.connected].join();
    },
    countries(): Array<{ code: string; name: string }> {
      return vpnCountries();
    },
    s(): any {
      return Vpn.status;
    },
    state(): string {
      return vpnState();
    },
    /** The fastest server near you (no country), as requested or in use. */
    fastest(): boolean {
      if (this.picking) return false;
      const code = Vpn.pending === 'switch' || (Vpn.pending === 'on' && Vpn.switchTo) ? Vpn.switchTo : (this.s?.country || '');
      return !code;
    },
    stateLabel(): string {
      if (this.state === 'switching') {
        const to = Vpn.switchTo ? this.countries.find((c) => c.code === Vpn.switchTo)?.name : '';
        return to ? (this.t.switchingTo || 'Switching to {0}…').replace('{0}', to) : (this.t.switching || 'Switching…');
      }
      return ({ on: this.t.protected, connecting: this.t.connecting, disconnecting: this.t.disconnecting, blocked: this.t.blocked, off: this.t.off, stale: this.t.helperDown } as Record<string, string>)[this.state] || '';
    },
    serverText(): string {
      const s = this.s;
      if (Vpn.pending === 'switch') return '…';
      if (!s?.server) return '–';
      // The flag says the country, so: "🇬🇷 Athens · gr110"
      const city = (s.server_city || '').split(',')[0].trim();
      const host = s.server.replace(/\.nordvpn\.com$/, '');
      return s.server_country ? flag(s.server_country) + (city ? city + ' · ' : '') + host
        : (s.server_city ? s.server_city + ' · ' : '') + s.server;
    },
    countryName(): string {
      const code = this.s?.country;
      if (!code) return this.t.fastest;
      return this.countries.find((c) => c.code === code)?.name || code;
    },
    trText(): string {
      const tr = this.s?.transmission;
      if (!tr?.found) return '–';
      if (tr.bound && this.s?.enabled) return this.t.usesVpn;
      return this.s?.enabled ? this.t.notYet : this.t.normalConnection;
    },
    /** How long this connection has lasted (only while connected). */
    uptime(): string {
      const from = this.s?.connected && !Vpn.pending ? Date.parse(this.s?.connected_since || '') : NaN;
      if (isNaN(from)) return '';
      const sec = Math.max(0, Math.floor((this.now - from) / 1000));
      const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
      const u = this.t;
      if (d) return `${d} ${u.unitDay || 'd'} ${h} ${u.unitHour || 'h'}`;
      if (h) return `${h} ${u.unitHour || 'h'} ${m} ${u.unitMinute || 'min'}`;
      return m ? `${m} ${u.unitMinute || 'min'}` : (u.underMinute || 'under a minute');
    },
    healthLabel(): string {
      const h: any = this.health;
      if (!h) return '';
      return h.ok ? (this.t.healthOk || 'Everything is fine') : (this.checkText(this.firstProblem) || this.t.leakFail || 'Problem');
    },
    firstProblem(): any {
      return (this.health?.checks || []).find((c: any) => !c.ok) || {};
    },
    readOnly(): string {
      return (this.t.readOnly || '').replace('{0}', String(this.s?.api_port || 9095));
    },
  },
  watch: {
    // Asked again a moment after the VPN changes, once the helper has looked
    vpnState() {
      clearTimeout((this as any).healthTimer);
      (this as any).healthTimer = setTimeout(() => this.loadHealth(), 1500);
    },
  },
  beforeUnmount() {
    clearTimeout((this as any).healthTimer);
  },
  mounted() {
    loadVpnCountries();
    this.loadHealth();
    // Keeps "Connected for" current while the panel is open
    this.clock = setInterval(() => { this.now = Date.now(); }, 15000);
  },
  unmounted() {
    clearInterval(this.clock);
  },
  methods: {
    /** A check in the app's language (the helper's English as the fallback). */
    checkText(c: any): string {
      const H = (this.t as any).health || {};
      if (c.id == 'vpn' && c.state == 'down') return c.text; // the helper's own reason
      const w = (c.value === 1 && H[c.id + '_' + c.state + '_1']) || H[c.id + '_' + c.state];
      if (!w) return c.text;
      const v = c.id == 'disk' ? String(Utils.formatBytes(c.value || 0) || '') : String(c.value ?? '');
      return String(Locale.formatString(w, v));
    },
    checkFix(c: any): string {
      const H = (this.t as any).health || {};
      return H[c.id + '_' + c.state + '_fix'] || c.fix;
    },
    async loadHealth() {
      if (!Vpn.controllable || !vpnHas('health')) return;
      try { this.health = await vpnRequest('/vpn/health', undefined, 20000); } catch (e) { this.health = null; }
    },
    msClass(ms: number) { return !ms ? 'srv-bad' : ms < 60 ? 'srv-good' : ms < 150 ? '' : 'srv-slow'; },
    async testServers() {
      this.testing = true;
      try { this.tested = (await vpnRequest('/vpn/servers/test', undefined, 30000)).servers || []; }
      catch (e: any) { Utils.responseToast(e?.message || String(e)); }
      this.testing = false;
    },
    /** Looks, from the NAS, at where Transmission's traffic really goes. */
    async leakTest() {
      this.leaking = true;
      try { this.leak = await vpnRequest('/vpn/leak-test', {}, 45000); }
      catch (e: any) { this.leak = null; Utils.responseToast(e?.message || String(e)); }
      this.leaking = false;
    },
    async pin(host: string) {
      await this.run(async () => {
        await vpnRequest('/vpn/server', { host });
        if (Vpn.status) Vpn.status.server_pinned = host;
        Utils.responseToast(host ? (Locale.formatString(this.t.switchingTo || 'Switching to {0}…', host.split('.')[0]) as string) : (this.t.autoChosen || 'The best server is chosen at each connection'));
      });
      this.tested = null;
    },
    size(n?: number): string {
      return (Utils.formatBytes(n || 0, 1) as string) || '0 B';
    },
    async run(fn: () => Promise<void>, undo?: () => void) {
      this.busy = true;
      try {
        await fn();
      } catch (e: any) {
        if (undo) undo();
        Utils.responseToast(e?.message || String(e));
      }
      this.busy = false;
    },
    toggle(ev: CustomEvent) {
      const on = !!ev.detail.checked;
      if (on === vpnWanted() || this.busy || Vpn.pending) return;
      const el = ev.target as any;
      this.run(() => setVpnEnabled(on), () => { el.checked = vpnWanted(); });
    },
    /** On: the fastest server near you, straight away. Off: choose a country. */
    fastestToggle(ev: CustomEvent) {
      const on = !!ev.detail.checked;
      if (on === this.fastest || this.busy || Vpn.pending) return;
      if (!on) {
        this.picking = true; // nothing changes until a country is chosen
        return;
      }
      this.picking = false;
      if (!this.s?.country && this.s?.enabled) return; // already on the fastest
      const el = ev.target as any;
      this.run(() => setVpnCountry(''), () => { el.checked = this.fastest; });
    },
    country(ev: CustomEvent) {
      const code = ev.detail.value || '';
      // Ionic also reports changes the app makes itself: only a new choice,
      // made while nothing else is under way, counts.
      if (!code || (code === (this.s?.country || '') && this.s?.enabled) || this.busy || Vpn.pending) return;
      const el = ev.target as any;
      // Choosing a country connects to it (and turns the VPN on); on failure
      // the picker goes back to the country actually in use.
      this.run(() => setVpnCountry(code), () => { el.value = this.s?.country || undefined; });
      this.picking = false;
    },
  },
});
</script>

<style scoped>
#vpn {
  padding: var(--s4);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2) var(--s3);
  margin-bottom: var(--s2);
}
.title {
  flex: 1 0 auto;
  font-size: var(--t-title);
  font-weight: 600;
}
/* A long state ("Switching to United Kingdom…") moves under the title and,
   only if even that is too narrow, is cut short (full text on hover) */
.status {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  min-width: 0;
  max-width: 100%;
  margin-inline-start: auto;
}
.pill-text {
  overflow: hidden;
  text-overflow: ellipsis;
}
.pill {
  /* Its full width when it fits (Safari cut "Protected" short otherwise) */
  flex: 0 0 auto;
  max-width: 100%;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  height: 28px;
  padding: 0 var(--s3);
  border-radius: var(--r-pill);
  border: 1px solid var(--app-hairline);
  font-size: var(--t-meta);
  font-weight: 600;
  white-space: nowrap;
}
.pill i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ion-color-medium);
}
.health-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 44px;
  height: 44px;
  margin: -8px -10px -8px -6px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--text-good, var(--ion-color-success));
  font-size: 24px;
  cursor: pointer;
}
.health-btn.bad { color: var(--ion-color-danger); }
.health-btn:focus-visible { outline: 2px solid var(--ion-color-primary); outline-offset: -4px; }
.health-problem {
  margin: 0 0 var(--s2);
  color: var(--ion-color-danger);
  font-weight: 500;
}
.health-problem small {
  display: block;
  margin-top: 2px;
  color: var(--ion-color-medium);
  font-size: var(--t-meta);
  font-weight: 400;
}
.pill.on i { background: var(--ion-color-success); }
.pill.blocked i, .pill.stale i { background: var(--ion-color-danger); }
.pill.connecting i, .pill.switching i, .pill.disconnecting i {
  background: var(--ion-color-warning);
  animation: vpn-pulse 1.2s ease-in-out infinite;
}
@keyframes vpn-pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .pill i { animation: none !important; } }
ion-list {
  background: transparent;
  padding: 0;
}
ion-item {
  --background: transparent;
  --padding-start: 0;
  --inner-padding-end: 0;
  --min-height: 44px;
  font-size: var(--t-control);
}
.value {
  color: var(--ion-color-medium);
  font-size: var(--t-meta);
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
ion-select {
  font-size: var(--t-meta);
  max-width: 170px;
  --padding-end: 0;
}
.note {
  margin: var(--s3) 0 0;
  font-size: var(--t-meta);
  line-height: 1.45;
  color: var(--ion-color-medium);
}
.note.bad { color: var(--ion-color-danger); }
.note.warn { color: var(--text-warn); }

</style>
