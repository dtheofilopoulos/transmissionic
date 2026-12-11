import { reactive } from 'vue';
import { Emitter } from './Emitter';

/**
 * The tabs of a page (torrent details, add torrent, server settings): the
 * tab bar on top, the pages side by side below, swiped with the browser's
 * own scroll snapping (no swipe library: smoother, and 70 KB less).
 */
export default class TabController {
  state = reactive({
    selectedTab:0,
    visibleTab:0,
    segments:{} as Record<string,any>
  })

  private wrapper: HTMLElement | null = null;
  private settle: any = null;
  private touching = false;
  private resize: ResizeObserver | null = null;
  private onScroll = () => {
    // Where the pages came to rest decides the tab ("scrollend" where the
    // browser has it, otherwise a short pause in scrolling, never while a
    // finger is still on the screen).
    clearTimeout(this.settle);
    if (!this.touching) this.settle = setTimeout(() => this.slideChanged(), 120);
  };
  private onScrollEnd = () => { clearTimeout(this.settle); this.slideChanged(); };
  private onTouchStart = () => { this.touching = true; clearTimeout(this.settle); };
  private onTouchEnd = () => { this.touching = false; this.onScroll(); };

  private nextTab = () => { this.setTab(this.state.selectedTab-0+1) };
  private previousTab = () => { this.setTab(this.state.selectedTab-1) };

  constructor() {
    Emitter.on("next-tab", this.nextTab);
    Emitter.on("previous-tab", this.previousTab);
  }

  // Remove listeners when the owning view closes, otherwise closed views
  // keep reacting to keyboard tab shortcuts.
  destroy(): void {
    Emitter.off("next-tab", this.nextTab);
    Emitter.off("previous-tab", this.previousTab);
    clearTimeout(this.settle);
    this.wrapper?.removeEventListener("scroll", this.onScroll);
    this.wrapper?.removeEventListener("scrollend", this.onScrollEnd);
    this.wrapper?.removeEventListener("touchstart", this.onTouchStart);
    this.wrapper?.removeEventListener("touchend", this.onTouchEnd);
    this.wrapper?.removeEventListener("touchcancel", this.onTouchEnd);
    this.resize?.disconnect();
    this.resize = null;
    this.wrapper = null;
  }

  init(swiper: unknown, segments: unknown): void {
    this.state.segments = segments as Record<string,any>;
    const el = swiper as HTMLElement | undefined;
    this.wrapper = el?.querySelector?.(".swiper-wrapper") as HTMLElement | null;
    if(!this.wrapper) return;
    this.wrapper.addEventListener("scroll", this.onScroll, { passive: true });
    this.wrapper.addEventListener("scrollend", this.onScrollEnd, { passive: true });
    this.wrapper.addEventListener("touchstart", this.onTouchStart, { passive: true });
    this.wrapper.addEventListener("touchend", this.onTouchEnd, { passive: true });
    this.wrapper.addEventListener("touchcancel", this.onTouchEnd, { passive: true });
    // Shown later (while loading it's hidden), turned or resized: the chosen
    // tab is put back in view.
    if (typeof ResizeObserver !== "undefined") {
      this.resize = new ResizeObserver(() => this.scrollToTab(this.state.selectedTab, false));
      this.resize.observe(this.wrapper);
    }
    if(this.state.selectedTab) this.scrollToTab(this.state.selectedTab, false);
  }

  private pageWidth(): number {
    return this.wrapper?.clientWidth || 0;
  }

  private scrollToTab(index: number, smooth: boolean): void {
    const w = this.pageWidth();
    if(!this.wrapper || !w) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dir = getComputedStyle(this.wrapper).direction == "rtl" ? -1 : 1;
    this.wrapper.scrollTo({ left: dir * index * w, behavior: (smooth && !reduce) ? "smooth" : "instant" as ScrollBehavior });
  }

  setTab(index: number|string|undefined, smooth=true): void {
    index = parseInt((index||0).toString());
    if(this.state.segments?.$el && index >= 0 && index < this.state.segments.$el.childNodes.length){
      if(this.wrapper && index >= this.wrapper.children.length) return; // that page isn't there (e.g. no files for a magnet)
      this.state.selectedTab=index;
      this.state.visibleTab=index;
      this.scrollToTab(index, smooth);

      const segment = this.state.segments.$el.childNodes[index];
      segment?.scrollIntoView?.({
        behavior: smooth ? 'smooth' : 'instant',
        block: 'nearest',
        inline: 'center'
      });
    }
  }

  async slideChanged(): Promise<void> {
    const w = this.pageWidth();
    if(!this.wrapper || !w) return;
    const activeIndex = Math.round(Math.abs(this.wrapper.scrollLeft) / w);
    if(activeIndex != this.state.selectedTab){
      this.state.selectedTab=activeIndex;
      this.state.visibleTab=activeIndex;
      const segment = this.state.segments?.$el?.childNodes?.[activeIndex];
      segment?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  isVisible(id: number): boolean{
    return (this.state.visibleTab >= id-1 && this.state.visibleTab <= id+1);
  }
  
}
