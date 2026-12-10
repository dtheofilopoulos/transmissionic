<template>
  <ion-content :fullscreen="fullscreen" ref="virtualscroll">
    <slot name="fab"></slot>
    <div slot="fixed" class="pull" ref="pull" :class="{ on: refreshing }" aria-hidden="true">
      <ion-spinner name="crescent" :paused="!refreshing"></ion-spinner>
    </div>

    <RecycleScroller
      :class="{ scroller:true, bottom }"
      ref="scroller"
      :items="items"
      :item-size="itemSize"
      :key-field="keyField ? keyField : null"
    >
      <template v-slot:before>
        <slot name="start"></slot>

        <template v-if="items.length==0">
          <slot name="empty">
            <div class="placeholder">
              <strong class="capitalize">{{ Locale.empty }}</strong>
              <p><slot name="search"></slot></p>
            </div>
          </slot>
        </template>
      </template>

      <template v-slot:default="{item}">
        <slot :item="item"></slot>
      </template>
    </RecycleScroller>
    
    <slot name="end"></slot>
    
  </ion-content>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { 
  IonContent,
  IonSpinner,
} from '@ionic/vue';
import { Locale } from "../../services/Locale";
import { Utils } from "../../services/Utils";

import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'

export default defineComponent({
  props: ['items','itemSize',"keyField","fullscreen","bottom","listbox"],
  emits: ['pull'],
  data() {
    return {
      refreshing:false,
      scrollIndex:0,
      lastScrollTop:0
    }
  },
  components: {
    IonContent,
    IonSpinner,
  },
  setup() {
    return {
      Locale
    }
  },
  mounted() {
    const scroller = this.$refs.scroller as any;

    Utils.customScrollbar(scroller, true, false);

    scroller.$el.addEventListener("scroll", () => this.handleScroll(scroller), false);
    // For screen readers the rows are a list to choose from (several at once)
    if(this.listbox){
      const wrap = scroller.$el.querySelector(".vue-recycle-scroller__item-wrapper");
      if(wrap){
        wrap.setAttribute("role", "list");
        wrap.setAttribute("aria-label", this.listbox);
      }
    }
    this.pullToRefresh(scroller.$el);
  },
  methods: {
    // Pulling the list down from its top refreshes it (touch screens)
    // The indicator is moved by writing its style directly, not through
    // Vue: a finger move must not redraw the list component.
    pullToRefresh(el: HTMLElement) {
      let x0 = 0, y0 = 0, on = false, pull = 0;
      const show = (p: number, dragging: boolean) => {
        pull = p;
        const ind = this.$refs.pull as HTMLElement | undefined;
        if(!ind) return;
        ind.classList.toggle("dragging", dragging);
        ind.classList.toggle("ready", p >= 60);
        ind.style.transform = `translate(-50%, ${p - 48}px)`;
        ind.style.opacity = String(Math.min(1, p / 50));
      };
      show(0, false);
      el.addEventListener("touchstart", (e: TouchEvent) => {
        on = e.touches.length==1 && el.scrollTop<=0 && !this.refreshing;
        if(on){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }
      }, { passive: true });
      el.addEventListener("touchmove", (e: TouchEvent) => {
        if(!on) return;
        const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
        // Up, sideways (the menu's swipe) or a list that has scrolled: not a pull
        if(dy<0 || el.scrollTop>0 || (pull==0 && Math.abs(dx)>Math.abs(dy))){ on = false; show(0, false); return; }
        show(Math.min(84, dy * 0.45), true);
      }, { passive: true });
      const end = () => {
        if(on && pull>=60){
          this.refreshing = true; show(60, false);
          this.$emit('pull');
          setTimeout(() => { this.refreshing = false; show(0, false); }, 800);
        }
        else show(0, false);
        on = false;
      };
      el.addEventListener("touchend", end, { passive: true });
      el.addEventListener("touchcancel", end, { passive: true });
    },
    // Scroll just enough to show row `index` (keyboard navigation)
    scrollToIndex(index: number) {
      const el = (this.$refs.scroller as any).$el as HTMLElement;
      const top = index * this.itemSize, bottom = top + this.itemSize;
      if(top < el.scrollTop) el.scrollTop = top;
      else if(bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    },
    handleScroll (element: Record<string,any>) {
      const container = this.$refs.virtualscroll as Record<string,any>;
      const st = element.$el.scrollTop;
      container.$el.classList.toggle("no-fab", (st > this.lastScrollTop));
      this.lastScrollTop = st <= 0 ? 0 : st;
    }
  }
})
</script>

<style scoped>
.pull {
  position: absolute;
  top: 0;
  left: 50%;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ion-card-background, var(--ion-background-color));
  box-shadow: 0 2px 10px rgba(0, 0, 0, .18);
  color: var(--ion-color-medium);
  pointer-events: none;
  z-index: 5;
}
.pull.ready, .pull.on { color: var(--ion-color-primary); }
.pull { transition: transform .2s ease, opacity .2s ease; }
.pull.dragging { transition: none; }
.pull ion-spinner { width: 20px; height: 20px; }
.scroller {
  height:100%;
}
.scroller.bottom {
  height:calc(100% - 50px);
}

.placeholder {
  position: absolute;
  width:100%;
  top: 50%;
  transform: translateY(-50%);
  text-align:center;
}

.placeholder strong {
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--ion-color-medium);
}

.placeholder p {
  font-size: 13px;
  color: var(--ion-color-medium);
  margin: 4px 0 0;
}
</style>