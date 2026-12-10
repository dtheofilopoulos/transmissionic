import { Emitter } from "./Emitter";

let isKeyPressed = {"ctrl":false,"alt":false} as Record<string,any>
let typing = false;

/**
 * The key as on a Latin keyboard. On a Greek (or any non-Latin) layout, and
 * with Alt on a Mac, the letter keys produce other characters ("τ", "†");
 * the shortcuts go by the key's position then, so they work on every layout.
 */
export function latinKey(event: KeyboardEvent): string {
    const m = /^Key([A-Z])$/.exec(event.code || "");
    if(m && !/^[a-zA-Z]$/.test(event.key)) return m[1].toLowerCase();
    if(event.code=="Slash" && event.key.length==1 && event.key!="/" && event.key!="?") return "/";
    return event.key;
}

export const Shortcuts = {
    listenKeys(): void {
        document.onkeydown = (keyDownEvent) => { this.keyEventHandler(keyDownEvent, true) };
        document.onkeyup = (keyUpEvent) => { this.keyEventHandler(keyUpEvent, false) };
    },

    keyEventHandler(event: KeyboardEvent, pressed: boolean): void {
        // Alt+F is ours (Search); without this the browser's menu opens too
        if(pressed && event.altKey && !event.ctrlKey && !event.metaKey && latinKey(event).toLowerCase()=="f") event.preventDefault();
        if(pressed && event.repeat) return; // a key held down acts once
        if(!pressed){
            isKeyPressed = {"ctrl":false,"alt":false};
        }
        if(event.key!="Control" && event.key!="Alt"){
            isKeyPressed["ctrl"] = event.ctrlKey || event.metaKey;
            isKeyPressed["alt"] = event.altKey;
            isKeyPressed[latinKey(event)] = pressed;
            const el = event.target as HTMLElement | null;
            typing = !!el && (el.tagName=="INPUT" || el.tagName=="TEXTAREA" || el.isContentEditable);
            if(pressed){
                this.checkShortcuts();
            }
        }
    },

    isPressed(keyCode: string): boolean {
        return isKeyPressed[keyCode] ? isKeyPressed[keyCode] : false;
    },

    getPressedKeys(): Array<string> {
        const pressed = [];

        for(const key in isKeyPressed){
            if(this.isPressed(key)){
                pressed.push(key);
            }
        }

        return pressed;
    },

    checkShortcuts(): void {
        const keys = this.getPressedKeys();

        switch (keys.toString()) {
            case "Enter":
            case "Shift,Enter":
                this.simulateClick();
                break;
            case "alt,t":
                this.call("add-torrent");
                break;
            case "alt,m":
                this.call("add-magnet");
                break;
            case "alt,u":
                this.call("add-url");
                break;
            case "alt,n":
                this.call("add-server");
                break;
            case "alt,s":
                this.call("settings");
                break;
            case "ctrl,a":
                if(!typing) this.call("select-all"); // in a text field it selects the text
                break;
            case "alt,f":
                this.call("open-search");
                break;
            case "Escape":
                this.call("clear-selection");
                break;
            case "alt,a":
                this.call("about");
                break;
            case "ctrl,alt,s":
                this.call("toggle-search");
                break;
            case "ctrl,alt,t":
                this.call("toggle-menu");
                break;
            case "alt,i":
                this.call("info-server");
                break;
            case "alt,c":
                this.call("config-server");
                break;
            case "1,alt":
            case "2,alt":
            case "3,alt":
            case "4,alt":
            case "5,alt":
            case "6,alt":
            case "7,alt":
            case "8,alt":
            case "9,alt":
                this.call("select-filter",keys[0]);
                break;
            case "ctrl,ArrowRight":
                this.call("next-tab");
                break;
            case "ctrl,ArrowLeft":
                this.call("previous-tab");
                break;
            default:
                break;
        }
    },

    simulateClick(): void {
        const active = document.activeElement as HTMLElement;
        if(active.nodeName!="ION-SELECT" && active.nodeName!="ION-BUTTON") {
            active.click();
        }
    },

    call(shortcut: string, data?: string): void {
        Emitter.emit(shortcut, data);
    }
}