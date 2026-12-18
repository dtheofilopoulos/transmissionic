import { reactive } from 'vue';
import {
  isPlatform,
  modalController,
  alertController,
  popoverController,
  actionSheetController,
  menuController,
  useBackButton
} from '@ionic/vue';
import { App } from '@capacitor/app';
import { Clipboard } from '@capacitor/clipboard';
import { Toast } from '@capacitor/toast';
import { ScreenReader } from '@capacitor/screen-reader';
import { StatusBar, Style } from '@capacitor/status-bar';
import { FileSharer } from '@byteowls/capacitor-filesharer';
import { Keyboard, KeyboardStyle } from '@capacitor/keyboard';
import { UserSettings } from "./UserSettings";
import { Locale } from "./Locale";
import { Shortcuts } from './Shortcuts';
import { Emitter } from './Emitter';

declare global {
  interface Window {
    Titlebar: any;
  }

  interface Navigator
  {
    registerProtocolHandler : (scheme: string, url: string, title: string) => void;
    unregisterProtocolHandler : (scheme: string, url: string) => void;
  }
}

const ipToCountryList: Record<string,any> = {};

/**
 * Closes the page a component is on (its own modal), not whichever happens
 * to be on top after a wait: a dialog or another page may have opened since.
 */
export function closeOwn(vm: any): void {
  const el = ownModal(vm);
  // ("handler": already decided, the page's own leave question isn't asked again)
  if (el?.dismiss) el.dismiss(undefined, 'handler');
  else modalController.dismiss();
}

/** The ion-modal a component is shown in. */
export function ownModal(vm: any): any {
  // ($el is a text node when the component has several root elements)
  const el = vm?.$el as Node | undefined;
  const start = el && el.nodeType !== 1 ? el.parentElement : el as HTMLElement | undefined;
  return start?.closest?.('ion-modal') as any;
}

/**
 * Asks before a page with unsaved changes closes, however it is closed:
 * the back arrow, Esc, the Android back button, a tap beside it or a swipe
 * down. `ask` returns whether it may close.
 */
export function guardLeave(vm: any, ask: () => Promise<boolean>): void {
  const el = ownModal(vm);
  if (el) el.canDismiss = (_data: any, role: string) => role === 'handler' ? Promise.resolve(true) : ask();
}

/** The app's language for dates and numbers, as the browser knows it. */
function lang(): string | undefined {
  const l = UserSettings.getLanguage();
  try { return (Intl as any).getCanonicalLocales(l)[0]; } catch (e) { return undefined; }
}

const formatters = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();
/** Date, time and unit formatters, made once per language (they are costly). */
function fmt(kind: 'time' | 'datetime'): Intl.DateTimeFormat;
function fmt(kind: string): Intl.NumberFormat;
function fmt(kind: string): any {
  const l = lang() || "", key = l + "|" + kind;
  let f = formatters.get(key);
  if (!f) {
    if (kind == 'time') f = new Intl.DateTimeFormat(l || undefined, { timeStyle: 'short' });
    else if (kind == 'datetime') f = new Intl.DateTimeFormat(l || undefined, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    else {
      try { f = new Intl.NumberFormat(l || undefined, { style: 'unit', unit: kind, unitDisplay: 'long' }); }
      // Unit names arrived in Safari 14.1: before that, plain English
      catch (e) { f = { format: (n: number) => n + " " + kind + (n == 1 ? "" : "s") } as unknown as Intl.NumberFormat; }
    }
    formatters.set(key, f as Intl.NumberFormat);
  }
  return f;
}

/**
 * A length of time rounded the way people say it (and as the app did
 * before): under 45 s "1 minute" at most, then minutes, hours, days, months
 * and years, in the app's language.
 */
export function humanize(ms: number): string {
  const s = Math.abs(ms) / 1000, m = s / 60, h = m / 60, d = h / 24;
  const say = (n: number, unit: string) => fmt(unit).format(Math.max(1, Math.round(n)));
  if (s < 45) return "< " + say(1, 'minute');
  if (s < 90) return say(1, 'minute');
  if (m < 45) return say(m, 'minute');
  if (m < 90) return say(1, 'hour');
  if (h < 22) return say(h, 'hour');
  if (h < 36) return say(1, 'day');
  if (d < 26) return say(d, 'day');
  if (d < 45) return say(1, 'month');
  if (d < 320) return say(d / 30.44, 'month');
  if (d < 548) return say(1, 'year');
  return say(d / 365.25, 'year');
}

const relFormats = new Map<string, Intl.RelativeTimeFormat>();
/** How long ago, worded by the browser in the app's language. */
export function relative(ms: number): string {
  if (!isFinite(ms)) return "";
  const l = lang() || "";
  let f = relFormats.get(l);
  if (!f) { f = new Intl.RelativeTimeFormat(l || undefined, { numeric: 'auto' }); relFormats.set(l, f); }
  const s = Math.abs(ms) / 1000, m = s / 60, h = m / 60, d = h / 24;
  const rf = f;
  const r = (n: number, u: Intl.RelativeTimeFormatUnit) => rf.format(-Math.max(1, Math.round(n)), u);
  if (s < 45) return f.format(0, 'second');
  if (m < 45) return r(m, 'minute');
  if (h < 22) return r(h, 'hour');
  if (d < 26) return r(d, 'day');
  if (d < 320) return r(d / 30.44, 'month');
  return r(d / 365.25, 'year');
}

/**
 * Says a message to screen readers, through one polite live region that is
 * always on the page (the toast itself isn't announced everywhere).
 */
export function announce(text: string): void {
  if (typeof document === "undefined" || !text) return;
  let el = document.getElementById("live-status");
  if (!el) {
    el = document.createElement("div");
    el.id = "live-status";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.className = "visually-hidden";
    document.body.appendChild(el);
  }
  // Emptied first, so the same message twice is announced twice.
  el.textContent = "";
  const node = el;
  setTimeout(() => { node.textContent = text; }, 50);
}

/**
 * Text as search compares it: lower case, without accents (Greek "ταινια"
 * finds "Ταινία"), with dots, dashes and underscores as spaces.
 */
export function fold(s: string): string {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ς/g, "σ").replace(/[._-]+/g, " ");
}

/** Names sorted as people expect: "Episode 2" before "Episode 10", accents and case aside. */
export const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** The app's own theme (its setting, not only the system's): the logo follows it. */
export const themeState = reactive({ dark: false });
/** The logo drawn for the app's current theme. */
export const logoFor = (dark: boolean): string => dark ? './assets/icon/logo-dark.svg' : './assets/icon/logo-light.svg';

export const Utils = {
  formatBytes(bytes: number, decimals = 2, speed = false): string|void{
    if(bytes===undefined||bytes<0) return;
    const useSpeed = speed && UserSettings.state.useBits;
    // SI units (1 kB = 1000 B), like Transmission's own interfaces.
    // Previously sizes were divided by 1024 but labelled MB/GB.
    const k = 1000;
    let unit = useSpeed ? Locale.units.bit : Locale.units.byte;
    if(speed){
      unit += Locale.units.perSecond
    }
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y'];
    
    if (bytes === 0) return '0 ' + unit;

    const val = (useSpeed) ? bytes*8 : bytes
    const i = Math.floor(Math.log(val) / Math.log(k));

    return (val / Math.pow(k, i)).toLocaleString(UserSettings.getLanguage(), {maximumFractionDigits:dm}) + ' ' + sizes[i] + unit;
  },

  getPercent(percentDone=0): string {
    return (percentDone*100).toLocaleString(UserSettings.getLanguage(), {maximumFractionDigits:2})+'%'
  },

  getRatio(ratio=0, decimal=3): string {
    return ratio.toLocaleString(UserSettings.getLanguage(), {maximumFractionDigits:decimal});
  },

  /** A length of time in words ("3 hours", "3 ώρες"); takes milliseconds. */
  durationToString(ms: number): string{
    if(ms<0 || !isFinite(ms)) return "∞";
    return humanize(ms);
  },

  secondsToDate(seconds: number, timeSince=false, hourOnly=false): string{
    // Not known yet (details still loading): nothing rather than an error
    if(seconds === 0) return Locale.never;
    if(seconds == null || !isFinite(seconds)) return "";
    const d = new Date(seconds*1000);
    const today = new Date().toDateString() === d.toDateString();
    let result = (hourOnly && today) ? fmt('time').format(d) : fmt('datetime').format(d);
    if(timeSince){
      result += " (" + this.timeSince(seconds) + ")";
    }
    return result
  },

  /** "8 hours ago", "πριν από 8 ώρες", "now": in the language's own grammar. */
  timeSince(seconds: number): string{
    return relative(Date.now()-seconds*1000);
  },

  /** Text made safe for v-html, with its web links clickable. */
  autoLink(unsafe: string): string {
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
    const text = String(unsafe ?? '');
    let out = '', last = 0;
    for (const m of text.matchAll(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi)) {
      let url = m[0];
      // Sentence punctuation after a link isn't part of it; a closing
      // bracket only when the link didn't open one.
      for (;;) {
        if (/[.,;:!?\]}]$/.test(url)) url = url.slice(0, -1);
        else if (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1);
        else break;
      }
      const at = m.index ?? 0;
      out += esc(text.slice(last, at));
      const href = /^www\./i.test(url) ? 'https://' + url : url;
      out += `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`;
      last = at + url.length;
    }
    return out + esc(text.slice(last));
  },

  async clipboardCopy(text: string): Promise<any> {
    let promise;
    if(isPlatform("capacitor")){
      promise = Clipboard.write({string: text})
    }
    else if(navigator.clipboard && navigator.clipboard.writeText) {
      promise = navigator.clipboard.writeText(text)
    }
    else {
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.value = text;
      input.focus();
      input.select();
      const result = document.execCommand('copy');
      input.remove();
      if (!result) {
        throw Error('Failed to copy text.')
      }
    }
    return promise;
  },

  // One lookup per address, shared by everyone asking (flags in the list,
  // the peers map). A failed lookup is forgotten so it can be tried again.
  ipToCountry(ip: string): Promise<any>{
    if(!ipToCountryList[ip]){
      ipToCountryList[ip] = fetch(`https://api.country.is/${ip}`)
        .then((res) => res.ok ? res.json() : null)
        .catch(() => null)
        .then((r) => {
          if(!r) delete ipToCountryList[ip];
          return r;
        });
    }
    return ipToCountryList[ip];
  },

  /** Transmission only accepts full paths: /volume1/x, C:\\x or \\\\server\\x */
  isAbsolutePath(path: string): boolean {
    const p = (path || "").trim();
    return /^\//.test(p) || /^[A-Za-z]:[\\/]/.test(p) || /^\\\\/.test(p);
  },

  trackerDomain(host: string): Record<string,any>{
    let result={};
    //eslint-disable-next-line
    const regex = /^(\w+):\/\/([\w\d\.-]+):?(\d+)?/;
    const matchs = host.match(regex);
    if(matchs){
      result = {
        protocol:matchs[1],
        domain:matchs[2],
        port:matchs[3] || 80
      }
    }
    return result;
  },

  actionStatusResult(action: string, current: number, percentDone: number): number{
    // Predict what will be the status of a torrent after an action
    switch (action) {
      case "start":
      case "start-now":
        return (percentDone==1) ? 6 : 4;
      case "verify":
        return 2;
      case "stop":
        return 0;
      default:
        return current;
    }
  },

  getTorrentFilters(torrent: Record<string,any>): Array<number> {
    const filters = [0];
    if(torrent.activityDate*1000 > Date.now()-60000) { // active
      filters.push(1);
    }
    if(torrent.status == 4){ // downloading
      filters.push(2);
    }
    if(torrent.status == 6) { // seeding
      filters.push(3);
    }
    if(torrent.percentDone == 1) { // completed
      filters.push(4);
    }
    if(torrent.status == 0) { // stopped
      filters.push(5);
    }
    if(torrent.errorString != "") { // error
      filters.push(6);
    }
    if(torrent.status == 3) { // queued
      filters.push(7);
    }
    if(torrent.status == 1 || torrent.status == 2) { // verifying
      filters.push(8);
    }
    return filters;
  },

  setTheme(theme: string): void {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches || window.navigator.userAgent.includes('AndroidDarkMode');
    let dark: boolean;
    switch (theme) {
      case "light":
        dark=false;
        break;
      case "dark":
        dark=true;
        break;
      default:
        dark=prefersDark
        break;
    }
    document.body.classList.toggle('dark', dark);
    themeState.dark = dark;
    if(isPlatform("ios")){
      Keyboard.setStyle({ style: dark ? KeyboardStyle.Dark : KeyboardStyle.Light});
    }
    this.setStatusBarColor(dark);
  },

  async responseToast(result: string): Promise<void> {
    let text;
    switch (result) {
      case "success":
        text = Locale.success
        break;
      case "":
        text = Locale.error.error
        break;
      default:
        text = this.localizeError(result);
        break;
    }
    announce(text);
    await Toast.show({text});
    try {
      if(await ScreenReader.isEnabled()){
        await ScreenReader.speak({ value: text, language: UserSettings.getLanguage() });
      }
    } catch (e) {
      return;
    }
  },

  localizeError(error: string): string{
    let result;
    let str = error ? error.toLowerCase() : "";
    const electronError = str.match(/net::[a-z_]+/)
    str = electronError ? electronError[0] : str;
    switch (str) {
      case "unable to reach host (timeout)":
      case "net::err_connection_timed_out":
        result = Locale.error.timeout;
        break;
      case "net::err_internet_disconnected":
      case "net::err_network_changed":
      case "net::err_address_unreachable":
        result = Locale.error.noInternetConnection;
        break;
      case "unable to reach host":
      case "net::err_connection_refused":
        result = Locale.error.hostUnreachable;
        break;
      case "unable to reach transmission daemon":
        result = Locale.error.daemonUnreachable;
        break;
      case "invalid token":
        result = Locale.error.invalidToken;
        break;
      case "authentication error":
        result = Locale.error.authenticationError;
        break;
      case "torrent not found":
        result = Locale.error.torrentNotFound;
        break;
      case "unregistered torrent":
        result = Locale.error.unregisteredTorrent;
        break;
      case "invalid argument":
        result = Locale.error.invalidArgument;
        break;
      case "http -1":
        result = Locale.error.requestAborted;
        break;
      case "connection failed":
        result = Locale.error.connectionFailed;
        break;
      case "could not connect to tracker":
        result = Locale.error.trackerConnectionError;
        break;
      case "no data found! ensure your drives are connected or use \"set location\". to re-download, remove the torrent and re-add it.":
        result = Locale.error.noDataFound;
        break;
      case "download directory path is not absolute":
        result = Locale.error.pathNotAbsolute;
        break;
      case "tracker did not respond":
        result = Locale.error.trackerDidNotRespond;
        break;
      case "not found":
        result = Locale.error.notFound;
        break;
      case "no response":
        result = Locale.error.noResponse;
        break;
      default:
        result = error;
        break;
    }
    if(result){
      const trackerError = result.match(/Tracker gave HTTP response code (\d+) \(([\w\s]+)\)/);
      if(trackerError){
        result = Locale.formatString(Locale.error.trackerResponseCode, trackerError[1], this.localizeError(trackerError[2])).toString();
      }
    }
    return result;
  },

  customScrollbar(el: unknown, shadowRoot=true, padding=true): void{
    if(el && isPlatform("desktop")){
      let content;
      if((el as any).$el){
        content = (el as any).$el as Element;
      }
      else{
        content = el as Element;
      }
      const styles = document.createElement('style');

      styles.textContent = `
      ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
      }

      ::-webkit-scrollbar-track {
          background:transparent;
      }

      ::-webkit-scrollbar-thumb {
          background:rgba(127,127,127,.2);
          border-radius:3px;
      }

      ::-webkit-scrollbar-thumb:hover {
          background:rgba(127,127,127,.5);
      }
      `;

      if(padding){
          styles.textContent+= `
          ::-webkit-scrollbar-button:increment {
            height:var(--offset-bottom);
          }

          ::-webkit-scrollbar-button:decrement {
              height:var(--offset-top);
          }
          `;
      }
      
      if(shadowRoot && content.shadowRoot){
        content.shadowRoot.appendChild(styles);
      }
      else {
        content.appendChild(styles);
      }
    }
  },

  customTitlebar(): void {
    if(window.Titlebar){
      window.Titlebar.new();

      window.Titlebar.shortcuts((shortcut: string) => {
        Shortcuts.call(shortcut);
      });
    }
  },

  setStatusBarColor(isDark: boolean): void {
    const statusBarColor = getComputedStyle(document.body).getPropertyValue('--ion-toolbar-background') || getComputedStyle(document.body).getPropertyValue('--ion-color-light') // --ion-color-primary
    if(isPlatform("capacitor") && (isPlatform("android") ||  isPlatform("ios"))){
      StatusBar.setStyle({style: isDark ? Style.Dark : Style.Light});
      StatusBar.setBackgroundColor({color:statusBarColor});
    }
    else if(isPlatform("electron")){
      if(window.Titlebar){
        window.Titlebar.updateBackground(statusBarColor)
      }
    }
  },

  customDirectives(app: Record<string, any>): void {
    app.directive('longpress', {
      beforeMount(el: any, binding: any) {
        let pressTimer: any = null
        
        const handler = () => {
          binding.value(parseInt(el.getAttribute("attr-id")))
        }
    
        const start = (e: any) => {
            if (e.type === 'click' && e.button !== 0) {
                return;
            }
            // A touch that only stops the list gliding isn't a press
            if (e.type === 'touchstart' && e.cancelable === false) return;
            // Held on a button (start/stop, queue order): that button, not the menu
            if (e.target?.closest?.('button')) return;
            if (pressTimer === null) {
                binding.value(); // Init fallback
                pressTimer = setTimeout(() => {
                    pressTimer = null;
                    handler()
                }, 600)
            }
        }
    
        const cancel = () => {
            if (pressTimer !== null) {
                clearTimeout(pressTimer)
                pressTimer = null
            }
        }
    
        el.addEventListener("mousedown", start);
        el.addEventListener("touchstart", start, {passive: true});
        el.addEventListener("click", cancel);
        el.addEventListener("mouseout", cancel);
        el.addEventListener("mouseup", cancel);
        el.addEventListener("touchend", cancel);
        el.addEventListener("touchcancel", cancel);
        el.addEventListener("touchmove", cancel, {passive: true});
      }
    })
  },

  backButtonHandle(): void {
    Emitter.on('back', () => { this.popState() });

    if(isPlatform('capacitor')){
      useBackButton(-1, async () => {
        const top = await this.getTop();
        if(!top.hasTop){
          App.exitApp();
        }
      });
    }
    else {
      window.addEventListener('popstate', (e: any) => {
        if (e.origin && e.origin !== window.location.origin)
          return;

        this.popState(e)
      });
    }
  },
  async popState(e: Event|null=null): Promise<void> {
    const top = await this.getTop();
    if(top.hasTop){
      e?.preventDefault();
      history.go(1);
    }
    if(top.actionsheet){
      top.actionsheet.dismiss();
    }
    else if(top.popover){
      top.popover.dismiss();
    }
    else if(top.alert){
      top.alert.dismiss();
    }
    else if(top.modal){
      top.modal.dismiss();
    }
    else if(top.menu){
      menuController.close();
    }
  },
  pushState(): void {
    if (!window.history.state?.modal) {
      const modalState = { modal: true };
      history.pushState(modalState, "");
    }
  },
  async getTop(): Promise<Record<string,any>> {
    const menu = await menuController.isOpen();
    const modal = await modalController.getTop();
    const alert = await alertController.getTop();
    const popover = await popoverController.getTop();
    const actionsheet = await actionSheetController.getTop();
    return {
      menu,
      modal,
      alert,
      popover,
      actionsheet,
      hasTop:(menu || modal || alert || popover || actionsheet)
    }
  },
  async loadAppleTouchIcon(): Promise<void> {
    // Workaround to prevent authentication error on iOS, see https://trac.transmissionbt.com/ticket/5329
    const data: string = await fetch("./assets/icon/apple-touch-icon.png")
      .then(response => response.blob())
      .then(blob => new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      }))
    document.querySelector("link[title=ATI]")?.setAttribute("href",data);
  },
  registerMagnetLinkProtocol(): void {
    if(!isPlatform("electron") && !isPlatform("capacitor")){
      const href = window.location.href.replace(window.location.hash,"");
      if(UserSettings.state.openMagnetLinks){
        if(navigator.registerProtocolHandler){
          navigator.registerProtocolHandler("magnet", `${href}#%s`, "Transmissionic Magnet Handler" );
        }
      }
      else if(navigator.unregisterProtocolHandler){
        navigator.unregisterProtocolHandler("magnet", `${href}#%s`);
      }
    }
  },
  downloadFile(content: string, filename: string, type: string) {
    const base64 = Buffer.from(content, 'utf-8').toString('base64');
    if(isPlatform("capacitor")){
      FileSharer.share({
        filename: filename,
        base64Data: base64,
        contentType: type,
      });
    }
    else {
      fetch(`data:${type};base64,${base64}`)
        .then(res => res.blob())
        .then(blob => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.style.display = 'none';
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
        })
    }
  }
}
