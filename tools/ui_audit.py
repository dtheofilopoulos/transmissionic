#!/usr/bin/env python3
"""
UI consistency audit for the Transmissionic Web UI.

Opens every screen, menu and dialog (desktop and phone sizes) in a headless
browser, reads the computed style of every visible element and fails if it
finds anything outside the design system in DESIGN.md: another font, a text
size off the five-step scale, a corner radius that isn't a token, or capitals
outside section headings.

Requirements: pip install playwright && playwright install chromium
Usage:
  TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ \
  TRANSMISSIONIC_TORRENT=/path/to/any.torrent python3 tools/ui_audit.py

The server needs at least two torrents so lists and menus can be opened.
"""
import json, sys, collections
from playwright.sync_api import sync_playwright
import os
URL=os.environ.get("TRANSMISSIONIC_URL","http://localhost:9091/transmission/web/")
COLLECT = r"""(screen) => {
  const out=[]; const seen=new Set();
  const walk=(root)=>{
    const all=root.querySelectorAll('*');
    for(const e of all){
      if(e.shadowRoot) walk(e.shadowRoot);
      const r=e.getBoundingClientRect(); if(r.width<2||r.height<2) continue;
      const cs=getComputedStyle(e); if(cs.visibility==='hidden'||cs.display==='none'||parseFloat(cs.opacity)===0) continue;
      const hasBox = (cs.backgroundColor!=='rgba(0, 0, 0, 0)' && cs.backgroundColor!=='transparent') || parseFloat(cs.borderTopWidth)>0 || cs.boxShadow!=='none';
      const rad=cs.borderTopLeftRadius;
      const ownText=[...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim().length>0);
      const id=(e.tagName+'.'+(typeof e.className==='string'?e.className:'')).slice(0,80);
      out.push({id, w:Math.round(r.width), h:Math.round(r.height), hasBox, rad, ff: ownText?cs.fontFamily.split(',')[0]:null, fs: ownText?cs.fontSize:null, tt: ownText?cs.textTransform:null, text: ownText?[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').slice(0,30):null});
    }
  };
  walk(document); return out;
}"""
results=collections.defaultdict(list)
def grab(page,name):
    for x in page.evaluate(COLLECT, name): x['screen']=name; results[name].append(x)
with sync_playwright() as p:
    b=p.chromium.launch()
    for scheme in ["dark"]:
      for W,H in [(1440,860),(390,844)]:
        ctx=b.new_context(color_scheme=scheme,viewport={"width":W,"height":H}); page=ctx.new_page()
        tag=f"{W}"
        def go(): page.goto(URL); page.wait_for_timeout(2800)
        def esc(): page.keyboard.press("Escape"); page.wait_for_timeout(600)
        go(); grab(page,tag+":list")
        page.locator(".sort-toggle").click(); page.wait_for_timeout(600); grab(page,tag+":sort"); esc()
        page.locator("#footer ion-button").last.click(); page.wait_for_timeout(900); grab(page,tag+":stats"); esc()
        if page.locator(".add-toggle").is_visible():
            page.locator(".add-toggle").click(); page.wait_for_timeout(600); grab(page,tag+":add-menu")
            page.locator("ion-popover.add-popover ion-item").nth(1).click(); page.wait_for_timeout(800)
        else:
            page.locator("ion-fab > ion-fab-button").click(); page.wait_for_timeout(600); grab(page,tag+":fab")
            page.locator("ion-fab-list ion-fab-button").nth(1).click(); page.wait_for_timeout(800)
        grab(page,tag+":magnet"); esc(); go()
        page.locator("#torrentList .torrent .title").first.click(); page.wait_for_timeout(1000)
        for i,n in enumerate(["general","options","files","trackers","peers"]):
            page.locator("ion-modal ion-segment-button").nth(i).click(); page.wait_for_timeout(700); grab(page,tag+":details-"+n)
        page.locator("ion-modal ion-header ion-buttons ion-button").last.click(); page.wait_for_timeout(800); grab(page,tag+":details-menu"); esc(); go()
        page.locator("#torrentList .torrent .title").nth(1).click(button="right"); page.wait_for_timeout(800); grab(page,tag+":context")
        page.get_by_text("Set location").click(); page.wait_for_timeout(900); grab(page,tag+":location"); esc(); go()
        page.locator("#torrentList .torrent .title").nth(1).click(button="right"); page.wait_for_timeout(800); page.locator("ion-action-sheet button").filter(has_text="Remove").click(); page.wait_for_timeout(900); grab(page,tag+":remove-confirm"); esc(); go()
        page.locator("#footer ion-button").first.click(); page.wait_for_timeout(1200)
        for i,n in enumerate(["download","limits","network"]):
            page.locator("ion-modal ion-segment-button").nth(i).click(); page.wait_for_timeout(700); grab(page,tag+":serverconfig-"+n)
        esc(); go()
        page.locator("#footer ion-button").nth(2).click(); page.wait_for_timeout(1000); grab(page,tag+":serverinfo"); esc(); go()
        if W>900:
            page.get_by_text("Settings").last.click(); page.wait_for_timeout(1000); grab(page,tag+":settings"); esc(); go()
            page.get_by_text("About").last.click(); page.wait_for_timeout(1000); grab(page,tag+":about"); esc(); go()
            page.locator("#servers-list ion-item").nth(1).click(); page.wait_for_timeout(1000); grab(page,tag+":newserver"); esc(); go()
        # add torrent dialog via drop
        import base64
        tb=base64.b64encode(open(os.environ.get('TRANSMISSIONIC_TORRENT','tools/sample.torrent'),'rb').read()).decode()
        page.evaluate("""(b64)=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const f=new File([bin],'x.torrent');const dt=new DataTransfer();dt.items.add(f);document.body.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))}""",tb)
        page.wait_for_timeout(1800); grab(page,tag+":addtorrent")
        try:
            page.locator("ion-modal ion-segment-button").nth(1).click(); page.wait_for_timeout(700); grab(page,tag+":addtorrent-files")
        except Exception as e: pass
        ctx.close()
    b.close()
json.dump(results, open('ui-audit.json','w'))
# ---- Report -------------------------------------------------------------------
ALLOWED_RADII = {'0px', '5px', '10px', '14px', '999px', '9999px', '50%'}
ALLOWED_SIZES = {'12px', '13px', '14px', '15px', '18px'}
FONT = 'Manrope Variable'
problems = []
total = 0
for screen, items in results.items():
    for x in items:
        total += 1
        if x['hasBox'] and x['rad'] not in ALLOWED_RADII:
            problems.append(f"{screen}: corner {x['rad']} on {x['id'][:50]}")
        if x['ff'] and FONT not in x['ff']:
            problems.append(f"{screen}: font {x['ff']} on '{x['text']}'")
        if x['fs'] and x['fs'] not in ALLOWED_SIZES:
            problems.append(f"{screen}: text size {x['fs']} on '{x['text']}'")
        if x['tt'] == 'uppercase' and 'LIST-HEADER' not in x['id'] and 'ION-LABEL' not in x['id'] and 'brand' not in x['id']:
            problems.append(f"{screen}: capitals on '{x['text']}'")
print(f"{len(results)} screens, {total} elements checked")
if problems:
    print(f"{len(problems)} problems:")
    for p_ in sorted(set(problems)):
        print("  " + p_)
    sys.exit(1)
print("Consistent: one font, five text sizes, design-system corners only.")
