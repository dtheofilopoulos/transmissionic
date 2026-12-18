<template>
  <div :class="['torrent', stateClass, { condensed, transferring: torrent.rateDownload > 0 && torrent.percentDone < 1, 'no-anim': !animate }]" tabindex="0">
    <div v-if="orderByPosition" class="order">
      <button type="button" class="order-btn" :aria-label="Locale.moveUp || 'Move up'" :title="Locale.moveUp || 'Move up'" @click="changeTorrentPosition($event,true)">
        <ion-icon :md="caretUpOutline" :ios="caretUpOutline" color="medium" aria-hidden="true"></ion-icon>
      </button>
      <button type="button" class="order-btn" :aria-label="Locale.moveDown || 'Move down'" :title="Locale.moveDown || 'Move down'" @click="changeTorrentPosition($event,false)">
        <ion-icon :md="caretDownOutline" :ios="caretDownOutline" color="medium" aria-hidden="true"></ion-icon>
      </button>
    </div>
    <button v-else type="button" class="control" :class="{ paused: (torrent.status==0), poster: !!posterURL }"
      :aria-label="torrent.status==0 ? Locale.actions.start : Locale.actions.stop"
      :title="torrent.status==0 ? Locale.actions.start : Locale.actions.stop"
      :style="posterURL ? { backgroundImage: 'url(' + posterURL + ')' } : undefined"
      @click="switchTorrentState($event)">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="torrent.status==0" d="M9 6.8v10.4c0 .8.9 1.3 1.6.8l8-5.2c.6-.4.6-1.2 0-1.6l-8-5.2C9.9 5.5 9 6 9 6.8z"/>
        <g v-else><rect x="7" y="6" width="3.6" height="12" rx="1.2"/><rect x="13.4" y="6" width="3.6" height="12" rx="1.2"/></g>
      </svg>
    </button>
    <div class="right">

      <div class="title" :title="torrent.name">
        <span class="name" v-if="mediaLabel">{{ mediaLabel }}</span>
        <span class="name" v-else><template v-for="(p, i) in nameParts" :key="i"><mark v-if="p.hit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span>
        <template v-if="show('labels')"><span v-for="l in (torrent.labels || [])" :key="l" class="label-chip">{{ l }}</span></template>
      </div>

      <div :class="{details:true,error:torrent.errorString!=''}">
        <div class="line">
          <!-- Download -->
          <span class="bloc fit" v-if="show('down')">
            <!-- Using PNGs instead of SVGs to improve performance of the virtualscroll -->
            <img class="icon" :src="downIcon" :alt="Locale.downloaded">
            {{ Utils.formatBytes(torrent.downloadedEver) }}
            <template v-if="torrent.rateDownload>1">
              ({{ Utils.formatBytes(torrent.rateDownload,2,true) }})
            </template>
          </span>

          <!-- Upload -->
          <span class="bloc fit" v-if="show('up')">
            <img class="icon" :src="upIcon" :alt="Locale.uploaded">
            {{ Utils.formatBytes(torrent.uploadedEver) }}
            <template v-if="torrent.rateUpload>1">
              ({{ Utils.formatBytes(torrent.rateUpload,2,true) }})
            </template>
          </span>
        </div>

        <div class="line end">
          <!-- Ratio -->
          <span class="bloc fit" v-if="show('ratio')">
            <img class="icon" :src="bothIcon" alt="Ratio">
            {{ Utils.getRatio(torrent.uploadRatio) }}
          </span>

          <!-- Time remaining -->
          <span class="bloc truncate" v-if="torrent.status==4 && show('eta')">
            <ion-icon :md="timeOutline" :ios="timeOutline"></ion-icon>
            {{ Utils.durationToString(torrent.eta*1000) }}
          </span>

          <!-- Verifying -->
          <span class="bloc truncate verifying" v-else-if="torrent.status==2">
            {{Locale.filters.verifying}} ({{Utils.getPercent(torrent.recheckProgress)}})
          </span>
          
          <!-- Queued -->
          <span class="bloc truncate" v-else-if="torrent.status==3">
            <ion-icon :md="hourglassOutline" :ios="hourglassOutline"></ion-icon>
            {{Locale.filters.queued}}
          </span>

          <!-- Error -->
          <span class="bloc truncate error" v-else-if="torrent.errorString!=''" :title="Utils.localizeError(torrent.errorString)">
            <ion-icon :md="warningOutline" :ios="warningOutline"></ion-icon>
            {{ Utils.localizeError(torrent.errorString) }}
          </span>

          <!-- Seeding time -->
          <span class="bloc fit muted" v-if="show('seeding') && torrent.secondsSeeding>0" :title="(Locale as any).rows?.seeding || 'Seeding time'">
            <ion-icon :md="arrowUpCircleOutline" :ios="arrowUpCircleOutline"></ion-icon>
            {{ Utils.durationToString(torrent.secondsSeeding*1000) }}
          </span>

          <!-- Added, folder -->
          <span class="bloc fit muted" v-if="show('added') && torrent.addedDate">{{ added }}</span>
          <span class="bloc truncate muted" v-if="show('dir') && torrent.downloadDir" :title="torrent.downloadDir">{{ folder }}</span>

          <!-- Size / Percent done -->
          <span class="bloc right fit" v-if="show('size')">
            {{ Utils.formatBytes(torrent.sizeWhenDone) }} ({{ Utils.getPercent(torrent.percentDone) }})
          </span>
        </div>
      </div>

      <div class="progress" aria-hidden="true">
        <div class="fill" :style="{ transform: 'scaleX(' + Math.min(1, Math.max(0, torrent.percentDone || 0)) + ')' }"></div>
      </div>
    
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { 
  IonIcon
} from '@ionic/vue';
import {
  arrowUpCircleOutline,
  timeSharp,
  timeOutline,
  hourglassSharp,
  hourglassOutline,
  warningSharp,
  warningOutline,
  caretUpSharp,
  caretUpOutline,
  caretDownSharp,
  caretDownOutline
} from 'ionicons/icons';
import { Locale } from "../../services/Locale";
import { Utils, fold } from "../../services/Utils";
import { Emitter } from "../../services/Emitter";
import { UserSettings } from '../../services/UserSettings';
import { Media, MediaInfo } from '../../services/Media';

export default defineComponent({
  props: ['torrent', 'highlight'],
  components: {
    IonIcon,
  },
  data() {
    return {
      downIcon:"./assets/down.svg",
      upIcon:"./assets/up.svg",
      bothIcon:"./assets/both.svg",
      // The list recycles rows while scrolling: animate only when the same
      // torrent changes, never when a row is reused for another one.
      animate: true,
    }
  },
  watch: {
    'torrent.id'() {
      this.animate = false;
      requestAnimationFrame(() => requestAnimationFrame(() => { this.animate = true }));
    }
  },
  setup() {

    return { 
      Locale,
      Utils,
      arrowUpCircleOutline,
      timeSharp,
      timeOutline,
      hourglassSharp,
      hourglassOutline,
      warningSharp,
      warningOutline,
      caretUpSharp,
      caretUpOutline,
      caretDownSharp,
      caretDownOutline
    }
  },
  computed: {
    /** The name in pieces, with what the search found marked. */
    nameParts(): Array<{ text: string, hit: boolean }> {
      const name = String(this.torrent?.name ?? "");
      const words = fold(this.highlight || "").split(/\s+/).filter(Boolean);
      if (words.length == 0) return [{ text: name, hit: false }];
      // Folded one character at a time, remembering where each came from
      let hay = ""; const from: number[] = [];
      for (let i = 0; i < name.length; i++) {
        const f = fold(name[i]);
        for (const ch of f) { hay += ch; from.push(i); }
      }
      const hit = new Array(name.length).fill(false);
      for (const w of words) {
        for (let at = hay.indexOf(w); at >= 0; at = hay.indexOf(w, at + 1)) {
          for (let k = at; k < at + w.length; k++) hit[from[k]] = true;
        }
      }
      const parts: Array<{ text: string, hit: boolean }> = [];
      for (let i = 0; i < name.length; i++) {
        const last = parts[parts.length - 1];
        if (last && last.hit === hit[i]) last.text += name[i];
        else parts.push({ text: name[i], hit: hit[i] });
      }
      return parts;
    },
    // Radarr/Sonarr's name for it and its poster (through Transmissionist);
    // while searching, the file name with what was found marked.
    media(): MediaInfo | null {
      if (!UserSettings.state.mediaInfo) return null;
      return Media.get(this.torrent?.hashString);
    },
    mediaLabel(): string {
      return this.media && !(this.highlight || '').trim() ? Media.label(this.media) : '';
    },
    posterURL(): string {
      return this.media && this.media.poster ? this.media.poster : '';
    },
    orderByPosition() {
      return UserSettings.state.orderBy=="queuePosition";
    },
    condensed() {
      return UserSettings.state.compactMode
    },
    // What this row shows (Settings → Torrent rows), while downloading or finished.
    fieldSet(): Set<string> {
      const v = this.torrent.percentDone >= 1 ? UserSettings.state.rowDone : UserSettings.state.rowActive;
      return new Set(String(v ?? '').split(','));
    },
    added(): string {
      return new Date(this.torrent.addedDate * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    },
    folder(): string {
      return String(this.torrent.downloadDir || '').replace(/\/+$/, '').split('/').pop() || '/';
    },
    // Colour of the play/pause button and progress bar
    stateClass(): string {
      if (this.torrent.errorString) return "state-error";
      switch (this.torrent.status) {
        case 1: case 2: return "state-checking";
        case 3: return "state-queued";
        case 4: return "state-downloading";
        case 5: case 6: return "state-seeding";
        default: return "state-stopped";
      }
    }
  },
  methods: {
    show(f: string): boolean {
      return (this.fieldSet as Set<string>).has(f);
    },
    switchTorrentState(e: Event){
      e.stopPropagation();
      Emitter.emit('switch', this.torrent.id)
    },
    changeTorrentPosition(e: Event, up: boolean) {
      e.stopPropagation();
      Emitter.emit("torrent-position",{
        id:this.torrent.id,
        up: up
      })
    }
  }
})
</script>

<style scoped>

img.icon {
  height:12px;
  width:12px;
  vertical-align:-1px;
}

.torrent {
  --state-color: var(--ion-color-medium);
  --state-rgb: var(--ion-color-medium-rgb);
  text-align:left;
  height:72px;
  padding: 10px 8px 10px 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  border-radius: var(--r, 10px);
}

.torrent.state-downloading { --state-color: var(--ion-color-success); --state-rgb: var(--ion-color-success-rgb); }
.torrent.state-seeding { --state-color: var(--ion-color-primary); --state-rgb: var(--ion-color-primary-rgb); }
.torrent.state-checking { --state-color: var(--ion-color-warning); --state-rgb: var(--ion-color-warning-rgb); }
.torrent.state-error { --state-color: var(--ion-color-danger); --state-rgb: var(--ion-color-danger-rgb); }

@media (hover: hover) {
  .torrent:hover {
    background: rgba(var(--ion-text-color-rgb, 0,0,0), 0.04);
  }
}

.torrent:focus-visible {
  outline: 2px solid rgba(var(--ion-color-primary-rgb), .5);
  outline-offset: -2px;
}

.torrent.condensed {
  height:46px;
  padding: 5px 8px 5px 0;
}

.torrent > div {
  display: inline-block;
  vertical-align: top;
}

.torrent .control {
  flex: 0 0 auto;
  width:36px;
  height:36px;
  margin: 0 var(--s4, 16px) 0 9px;
  padding: 0;
  border: none;
  border-radius: var(--r, 10px);
  background: rgba(var(--state-rgb), 0.14);
  color: var(--state-color);
  cursor:pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform .1s ease;
}

.torrent .control svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

/* With a poster: the poster fills the button, the play/pause mark on a
   small dark disc so it stays readable on any picture */
.torrent .control.poster {
  width: 36px;
  height: 52px;
  margin-top: -8px;
  margin-bottom: -8px;
  border-radius: 6px;
  background-size: cover;
  background-position: center;
  color: #fff;
  box-shadow: inset 0 0 0 1px rgba(0,0,0,.12);
}
.torrent .control.poster svg {
  width: 22px;
  height: 22px;
  padding: 3px;
  border-radius: 50%;
  background: rgba(0,0,0,.5);
}
.torrent.condensed .control.poster {
  width: 26px;
  height: 36px;
  margin-top: -4px;
  margin-bottom: -4px;
}
.torrent .control:hover {
  background: rgba(var(--state-rgb), 0.26);
}

.torrent .control:active {
  transform: scale(.92);
}

.torrent.condensed .control {
  width: 28px;
  height: 28px;
  margin: 4px 14px 4px 4px;
}

.torrent.condensed .control svg {
  width: 16px;
  height: 16px;
}

.torrent .order {
  width:20px;
  height:40px;
  margin:10px 20px;
  font-size: 20px;
}

.torrent.condensed .order {
  width: 16px;
  height: 32px;
  margin: 0px 15px;
  font-size: 16px;
}

.torrent .order {
  display: flex;
  flex-direction: column;
}
.torrent .order-btn {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-size: inherit;
  cursor: pointer;
  border-radius: 6px;
}
.torrent .order-btn:focus-visible { outline: 2px solid var(--ion-color-primary); outline-offset: 1px; }

.torrent .right {
  position: relative;
  width: calc(100% - 60px);
  flex:1;
  align-self: stretch;
}

.torrent .title {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  font-size: var(--t-body, 15px);
  font-weight: 550;
  overflow: hidden;
  line-height: 20px;
  letter-spacing: -0.01em;
}

.torrent .title .name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Labels: small tags at the end of the name line */
.torrent .label-chip {
  flex: 0 0 auto;
  height: 18px;
  padding: 0 6px;
  border-radius: var(--r-sm, 5px);
  background: rgba(var(--ion-color-primary-rgb), .14);
  color: var(--ion-color-primary);
  font-size: var(--t-label, 12px);
  font-weight: 600;
  line-height: 18px;
  letter-spacing: 0;
  white-space: nowrap;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.torrent .details {
  height: 22px;
  display:flex;
  flex-flow: wrap;
  flex-direction: row;
  width:100%;
  font-size: var(--t-meta, 13px);
  font-variant-numeric: tabular-nums;
  color:var(--ion-color-medium);
  padding-bottom: 0;
  overflow: hidden;
  position:absolute;
  bottom: 10px;
  line-height: 18px;
}

.torrent.condensed .details {
  bottom: -2px;
}

.torrent .details > * {
  white-space: nowrap;
}

.torrent .details .error {
  color:var(--ion-color-danger);
}

.torrent .details .verifying {
  color:var(--text-warn);
}

.torrent .details .bloc {
  height:18px;
  margin-right:4px;
}

.torrent .details .fit {
  flex: 0 0 auto;
}
.torrent .details .truncate {
  flex: 1 1 1%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.torrent .details .bloc.right {
  margin-right:0px;
  float: right;
  width: auto;
  margin-left: auto;
}

.torrent .details .line {
  height: 18px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: max-content;
}

.torrent .details .end {
  flex: 1;
  display: flex;
  max-width: inherit;
}

.torrent .progress {
  /* The bar's changes stay inside it: no layout or paint of the row. */
  contain: strict;
  position:absolute;
  bottom:0;
  left:0;
  width:100%;
  height:4px;
  border-radius: var(--r-pill, 999px);
  background: rgba(var(--state-rgb), 0.18);
  overflow: hidden;
}

.torrent .progress .fill {
  height: 100%;
  background: var(--state-color);
  border-radius: var(--r-pill, 999px);
}

.torrent.condensed .progress {
  bottom: -4px;
  left: -5px;
  width: calc(100% + 10px);
  height: calc(100% + 8px);
  z-index: -1;
  opacity: .2;
  border-radius: var(--r, 10px);
  background: transparent;
}

.torrent.condensed .progress .fill {
  border-radius: 0;
}

.torrent .details ion-icon {
  vertical-align:-2px;
}

.torrent.selected {
  background: rgba(var(--ion-color-primary-rgb), 0.14);
}

.torrent.selected .title {
  color: var(--ion-color-primary)
}

.torrent.condensed .title {
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Narrow by the list's own width, not the window's: with the side menu
 * open beside it the list is narrower than the screen. */
@container torrent-row (max-width: 800px) {
  .torrent .title {
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Narrow screens: one title line, two stats lines, progress at the bottom */
  .torrent:not(.condensed) {
    padding-top: 6px;
    padding-bottom: 6px;
  }

  .torrent:not(.condensed) .details {
    height: 34px;
    bottom: 6px;
    line-height: 17px;
    flex-direction: column;
    flex-wrap: nowrap;
  }

  .torrent:not(.condensed) .details .line {
    width: 100%;
    height: 17px;
  }

  .torrent.condensed .details.error .bloc {
    display:none;
  }

  .torrent.condensed .details.error .error {
    display:block;
  }
}

/* Browsers without container queries (iOS 15): by the window's width, as before */
@supports not (container-type: inline-size) {
  @media (max-width: 800px) {
  .torrent .title {
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Narrow screens: one title line, two stats lines, progress at the bottom */
  .torrent:not(.condensed) {
    padding-top: 6px;
    padding-bottom: 6px;
  }

  .torrent:not(.condensed) .details {
    height: 34px;
    bottom: 6px;
    line-height: 17px;
    flex-direction: column;
    flex-wrap: nowrap;
  }

  .torrent:not(.condensed) .details .line {
    width: 100%;
    height: 17px;
  }

  .torrent.condensed .details.error .bloc {
    display:none;
  }

  .torrent.condensed .details.error .error {
    display:block;
  }
  }
}

</style><style scoped>
/* Moving highlight on the bar while data is arriving */
.torrent .progress .fill {
  position: relative;
  overflow: hidden;
}

.torrent.transferring .progress .fill::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .45), transparent);
  transform: translateX(-100%);
  animation: progress-shimmer 1.8s ease-in-out infinite;
}

@keyframes progress-shimmer {
  to { transform: translateX(100%); }
}

/* Progress eases to its new value instead of jumping */
.torrent .progress .fill {
  /* Scaled rather than resized: moves on the compositor, no layout.
   * Square ends: the track's rounded corners clip it. */
  width: 100%;
  border-radius: 0 !important;
  transform-origin: left center;
  transition: transform .6s cubic-bezier(.2, .7, .2, 1), background-color .4s ease;
}
.torrent.no-anim .progress .fill {
  transition: none;
}

/* A torrent that just finished: one soft pulse of its row */
.torrent.just-finished {
  animation: finished-pulse 1.8s ease-out;
}
@keyframes finished-pulse {
  0% { background-color: rgba(var(--ion-color-success-rgb), .22); }
  100% { background-color: transparent; }
}

@media (prefers-reduced-motion: reduce) {
  .torrent.transferring .progress .fill::after { animation: none; }
  .torrent .progress .fill { transition: none; }
  .torrent.just-finished { animation: none; }
}
</style>
