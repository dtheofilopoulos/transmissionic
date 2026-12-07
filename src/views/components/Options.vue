<template>
  <ion-content class="ion-padding" ref="content">
    <ion-list>
      <ion-list-header>
        {{ Locale.bandwidth }}
      </ion-list-header>
      <ion-item>
        <div class="left">
          <ion-label position="floating">
           {{ Locale.downloadLimit }} ({{ speedUnit }})
          </ion-label>
          <ion-input v-model.number="details.downloadLimit" type="number" :disabled="!details.downloadLimited"></ion-input>
        </div>
        <span class="swiper-no-swiping" slot="end">
          <ion-toggle v-model="details.downloadLimited" slot="end" class="swiper-no-swiping"></ion-toggle>
        </span>
      </ion-item>
      <ion-item>
        <div class="left">
          <ion-label position="floating">
            {{ Locale.uploadLimit }} ({{ speedUnit }})
          </ion-label>
          <ion-input v-model.number="details.uploadLimit" type="number" :disabled="!details.uploadLimited"></ion-input>
        </div>
        <span class="swiper-no-swiping" slot="end">
          <ion-toggle v-model="details.uploadLimited" slot="end" class="swiper-no-swiping"></ion-toggle>
        </span>
      </ion-item>
      <ion-item>
        <ion-label position="floating">
          {{ Locale.peersLimit }}
        </ion-label>
        <ion-input v-model.number="details['peer-limit']" type="number"></ion-input>
      </ion-item>
      <ion-item>
        <ion-label>
          {{ Locale.priority.priority }}
        </ion-label>
        <ion-select placeholder="Select One" v-model="details.bandwidthPriority" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
          <ion-select-option :value="1">{{ Locale.priority.high }}</ion-select-option>
          <ion-select-option :value="0">{{ Locale.priority.normal }}</ion-select-option>
          <ion-select-option :value="-1">{{ Locale.priority.low }}</ion-select-option>
        </ion-select>
      </ion-item>
      <ion-item v-if="details.sequential_download!==undefined">
        <ion-label class="ion-text-wrap">{{ Locale.sequentialDownload }}</ion-label>
        <span class="swiper-no-swiping" slot="end">
          <ion-toggle v-model="details.sequential_download"></ion-toggle>
        </span>
      </ion-item>
    </ion-list>

    <ion-list>
      <ion-list-header>
        {{ Locale.ratio }}
      </ion-list-header>
      <ion-item>
        <!-- seedRatioMode : 0 = global settings, 1 = yes, 2 = no -->
        <ion-label>
          {{ Locale.useGlobalLimit }}
        </ion-label>
        <TriToggle
          :value="details.seedRatioMode"
          :true="0"
          v-on:update="details.seedRatioMode=$event.checked ? 0 : 2"
          slot="end"
        ></TriToggle>
        
        
      </ion-item>
      <ion-item :disabled="details.seedRatioMode==0">
        <div class="left">
          <ion-label position="floating">
            {{ Locale.seedRatioLimit }}
          </ion-label>
          <ion-input v-model.number="details.seedRatioLimit" type="number" :disabled="details.seedRatioMode==2"></ion-input>
        </div>
        <TriToggle
          :value="details.seedRatioMode"
          :true="1"
          :false="2"
          v-on:update="details.seedRatioMode=$event.checked ? 1 : $event.value"
          slot="end"
        ></TriToggle>
      </ion-item>
    </ion-list>

    <ion-list>
      <ion-list-header>
        {{ Locale.inactivity }}
      </ion-list-header>
      <ion-item>
        <!-- seedIdleMode : 0 = global settings, 1 = yes, 2 = no -->
        <ion-label>
          {{ Locale.useGlobalLimit }}
        </ion-label>
        <TriToggle
          :value="details.seedIdleMode"
          :true="0"
          v-on:update="details.seedIdleMode=$event.checked ? 0 : 2"
          slot="end"
        ></TriToggle>
      </ion-item>
      <ion-item :disabled="details.seedIdleMode==0">
        <div class="left">
          <ion-label position="floating">
            {{ Locale.stopWhenInactive }}
          </ion-label>
          <ion-input v-model.number="details.seedIdleLimit" type="number" :disabled="details.seedIdleMode==2"></ion-input>
        </div>
        <TriToggle
          :value="details.seedIdleMode"
          :true="1"
          :false="2"
          v-on:update="details.seedIdleMode=$event.checked ? 1 : $event.value"
          slot="end"
        ></TriToggle>
        
      </ion-item>

    </ion-list>

    <ion-list v-if="details.labels!==undefined || details.group!==undefined">
      <ion-list-header>
        {{ Locale.organize }}
      </ion-list-header>

      <ion-item v-if="details.labels!==undefined">
        <div class="left">
          <ion-label position="floating">{{ Locale.labels }}</ion-label>
          <ion-input v-model="labelsText" :placeholder="Locale.labelsHint" autocapitalize="off"></ion-input>
        </div>
      </ion-item>

      <ion-item v-if="details.group!==undefined">
        <ion-label>{{ Locale.bandwidthGroup }}</ion-label>
        <ion-select v-model="details.group" :okText="Locale.ok" :cancelText="Locale.actions.cancel">
          <ion-select-option value="">{{ Locale.none }}</ion-select-option>
          <ion-select-option v-for="g in groupNames" :key="g" :value="g">{{ g }}</ion-select-option>
        </ion-select>
      </ion-item>
    </ion-list>
  </ion-content>
</template>

<script lang="ts">
import { defineComponent, inject } from 'vue';
import { 
  IonContent,
  IonList,
  IonItem,
  IonListHeader,
  IonLabel,
  IonInput,
  IonToggle,
  IonSelect,
  IonSelectOption,
} from '@ionic/vue';
import TriToggle from './TriToggle.vue'
import { Locale } from "../../services/Locale";
import { Utils } from "../../services/Utils";
import { UserSettings } from "../../services/UserSettings";
import { TransmissionRPC } from "../../services/TransmissionRPC";

export default defineComponent({
  components: {
    TriToggle,
    IonContent,
    IonList,
    IonItem,
    IonListHeader,
    IonLabel,
    IonInput,
    IonToggle,
    IonSelect,
    IonSelectOption,
  },
  data() {
    return {
      details:{} as Record<string,any>,
      groups:[] as Array<Record<string,any>>
    }
  },
  setup() {
    return { 
      Utils,
      Locale
    }
  },
  created() {
    this.details = inject('newOptions') as Record<string,any>;
  },
  async mounted() {
    Utils.customScrollbar(this.$refs.content)
    if(TransmissionRPC.supportsGroups()){
      this.groups = await TransmissionRPC.getGroups();
    }
  },
  computed: {
    // Labels edited as "movies, 4k"; stored as ["movies","4k"]
    labelsText: {
      get(): string {
        return (this.details.labels || []).join(", ");
      },
      set(value: string) {
        const list = (value || "").split(",").map((x) => x.trim()).filter(Boolean);
        this.details.labels = [...new Set(list)];
      }
    },
    groupNames(): Array<string> {
      const names = this.groups.map((g) => g.name);
      // keep a group the torrent uses even if the server no longer lists it
      if(this.details.group && !names.includes(this.details.group)) names.push(this.details.group);
      return names;
    },
    speedUnit:() => {
      return 'K' + (UserSettings.state.useBits ? Locale.units.bit : Locale.units.byte) + Locale.units.perSecond
    }
  }
})
</script>

<style scoped>
.left {
  /* Label above field, in normal flow so the row takes its height from it
     (it used to be absolutely positioned and overflowed the row). */
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
}

ion-item p {
  color:var(--color-medium);
}

div[slot="start"]{
  max-width: calc(100% - 68px);
  margin-inline-end:0px;
}
</style>