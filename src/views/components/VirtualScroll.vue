<template>
  <ion-content :fullscreen="fullscreen" ref="virtualscroll">
    <slot name="fab"></slot>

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
} from '@ionic/vue';
import { Locale } from "../../services/Locale";
import { Utils } from "../../services/Utils";

import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'

export default defineComponent({
  props: ['items','itemSize',"keyField","fullscreen","bottom"],
  data() {
    return {
      scrollIndex:0,
      lastScrollTop:0
    }
  },
  components: {
    IonContent,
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
  },
  methods: {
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