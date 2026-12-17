// Must stay first: installs a SHA-1 fallback before parse-torrent loads
import './polyfills/webcrypto';
import { IonicVue, isPlatform } from '@ionic/vue';
import { createApp } from 'vue'
import { watchKeyboard } from './services/Keyboard';
import App from './views/App.vue'
import router from './router';
import VueVirtualScroller from 'vue-virtual-scroller'

import { defineCustomElements } from '@ionic/pwa-elements/loader';

import { FileHandler } from "./services/FileHandler";
import { Shortcuts } from "./services/Shortcuts";
import { Utils } from "./services/Utils";
import { Where } from "./services/Where";

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/* Theme variables */
import './theme/variables.css';
import './theme/style.css';
import '@fontsource-variable/manrope';
import './theme/modern.css';

defineCustomElements(window);

FileHandler.listenFileOpen();

Shortcuts.listenKeys();

const app = createApp(App)
  .use(IonicVue, {
    /*mode: "ios",*/
    // Just the arrow: the title sits next to it on every platform, and the
    // word "Back" ran into long titles on iPhone.
    backButtonText: ''

  })
  .use(router)
  .use(VueVirtualScroller)

Utils.customDirectives(app);

if(isPlatform("electron")){
  Utils.customTitlebar();
}

if(isPlatform("ios") && isPlatform("mobileweb")){
  Utils.loadAppleTouchIcon();
}

Utils.backButtonHandle();

router.isReady().then(() => {
  app.mount('#app');
  watchKeyboard();
  // Home or away: the address that suits where the device is (in the
  // background, so the first screen isn't held up).
  Where.check().finally(() => Where.refresh());
  Where.watch();
});

// The service worker (notifications, and the cache that makes later starts
// immediate) is installed once the app is up, so it never delays the first
// screen. Only for the web interface over https or on this computer.
if(!isPlatform("electron") && !isPlatform("capacitor") && 'serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => undefined);
  });
}
// Icons next to text are decoration: screen readers read the text, not an
// unnamed image for every icon. Icons that carry meaning on their own get an
// aria-label where they're used, and those are left alone.
function hideDecorativeIcons(root: ParentNode): void {
  root.querySelectorAll('ion-icon:not([aria-label]):not([aria-hidden])').forEach((el) => el.setAttribute('aria-hidden', 'true'));
}
hideDecorativeIcons(document);
new MutationObserver((records) => {
  for (const r of records) {
    r.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      const el = n as Element;
      if (el.tagName === 'ION-ICON' && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-hidden')) el.setAttribute('aria-hidden', 'true');
      else hideDecorativeIcons(el);
    });
  }
}).observe(document.documentElement, { childList: true, subtree: true });
