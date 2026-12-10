<template>
  <teleport to="body">
    <!-- A real modal dialog: on top of everything, the page behind it inert,
         Esc closes it, and focus stays inside -->
    <dialog ref="dialog" class="cmdk-scrim" :aria-label="Locale.commandBar" @mousedown.self="$emit('close')" @cancel.prevent="$emit('close')">
      <div class="cmdk">
        <div class="cmdk-input">
          <ion-icon :icon="searchOutline" aria-hidden="true"></ion-icon>
          <input
            ref="input"
            v-model="query"
            :placeholder="Locale.commandBarHint"
            spellcheck="false"
            autocomplete="off"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            :aria-activedescendant="results.length ? 'cmdk-'+active : undefined"
            @keydown="onKey">
          <kbd>Esc</kbd>
        </div>

        <div id="cmdk-list" class="cmdk-list" ref="list" role="listbox">
          <template v-for="(group, g) in grouped" :key="g">
            <div class="cmdk-section">{{ group.section }}</div>
            <div
              v-for="item in group.items"
              :key="item.index"
              :id="'cmdk-'+item.index"
              role="option"
              :aria-selected="item.index==active"
              :class="{ 'cmdk-item': true, active: item.index==active }"
              @mousemove="active=item.index"
              @click="run(item.index)">
              <ion-icon :icon="item.icon" aria-hidden="true"></ion-icon>
              <span class="cmdk-label">{{ item.label }}</span>
              <span v-if="item.hint" class="cmdk-hint">{{ item.hint }}</span>
              <span v-if="item.keys" class="cmdk-keys">
                <kbd v-for="k in item.keys" :key="k">{{ k }}</kbd>
              </span>
            </div>
          </template>
          <div v-if="results.length==0" class="cmdk-empty">{{ Locale.noResult }}</div>
        </div>
      </div>
    </dialog>
  </teleport>
</template>

<script lang="ts">
import { defineComponent, PropType } from 'vue';
import { IonIcon } from '@ionic/vue';
import { searchOutline } from 'ionicons/icons';
import { Locale } from "../../services/Locale";

export interface Command {
  section: string,
  label: string,
  icon: string,
  hint?: string,
  keys?: Array<string>,
  // extra words that should also match (e.g. "pause" for Stop)
  terms?: string,
  run: () => void
}

// Case- and accent-insensitive, so "ληψη" finds "Λήψη"
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default defineComponent({
  components: { IonIcon },
  props: {
    commands: { type: Array as PropType<Array<Command>>, required: true },
    torrents: { type: Array as PropType<Array<Command>>, required: true },
  },
  emits: ['close'],
  data() {
    return { query: "", active: 0 }
  },
  setup() {
    return { Locale, searchOutline }
  },
  computed: {
    results(): Array<Command> {
      const words = fold(this.query).split(/\s+/).filter(Boolean);
      const match = (c: Command) => {
        const hay = fold(c.label + " " + (c.terms || "") + " " + c.section);
        return words.every((w) => hay.includes(w));
      };
      if(words.length==0){
        return this.commands;
      }
      // Names that start with the query first, then the rest
      const rank = (list: Array<Command>) => {
        const found = list.filter(match);
        const first = fold(words[0]);
        return [
          ...found.filter((c) => fold(c.label).startsWith(first)),
          ...found.filter((c) => !fold(c.label).startsWith(first)),
        ];
      };
      return [...rank(this.commands), ...rank(this.torrents).slice(0, 50)];
    },
    grouped(): Array<{section: string, items: Array<Command & {index: number}>}> {
      const groups: Array<{section: string, items: Array<Command & {index: number}>}> = [];
      this.results.forEach((c, index) => {
        let g = groups.find((x) => x.section==c.section);
        if(!g){
          g = { section: c.section, items: [] };
          groups.push(g);
        }
        g.items.push({ ...c, index });
      });
      return groups;
    }
  },
  watch: {
    query() {
      this.active = 0;
    },
    active() {
      this.$nextTick(() => {
        const el = (this.$refs.list as HTMLElement)?.querySelector('.cmdk-item.active') as HTMLElement;
        el?.scrollIntoView({ block: "nearest" });
      });
    }
  },
  mounted() {
    const d = this.$refs.dialog as any;
    try { if (d?.showModal && !d.open) d.showModal(); } catch (e) { d?.setAttribute('open', ''); }
    (this.$refs.input as HTMLInputElement).focus();
  },
  beforeUnmount() {
    const d = this.$refs.dialog as any;
    try { if (d?.open) d.close(); } catch (e) { /* already gone */ }
  },
  methods: {
    onKey(e: KeyboardEvent) {
      const n = this.results.length;
      if(e.key=="ArrowDown"){
        e.preventDefault();
        this.active = n ? (this.active + 1) % n : 0;
      }
      else if(e.key=="ArrowUp"){
        e.preventDefault();
        this.active = n ? (this.active - 1 + n) % n : 0;
      }
      else if(e.key=="Enter"){
        e.preventDefault();
        this.run(this.active);
      }
      else if(e.key=="Escape"){
        e.preventDefault();
        this.$emit('close');
      }
      // Keep list shortcuts (Space, Delete, j/k) from firing while typing
      e.stopPropagation();
    },
    run(index: number) {
      const c = this.results[index];
      if(c){
        this.$emit('close');
        // after the bar is gone, so dialogs opened by the command get focus
        setTimeout(() => c.run(), 0);
      }
    }
  }
})
</script>
