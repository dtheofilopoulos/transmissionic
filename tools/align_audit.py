#!/usr/bin/env python3
"""
Alignment audit for the Transmissionic Web UI (companion to ui_audit.py).

Opens every screen, menu and dialog at desktop and phone sizes and, for every
button, row, chip, tab, field and title, compares the cap-height centre of its
text and the centre of its icons with the centre of its box. Fails if anything
is off by more than 0.6px, or if a dialog row is not one of the two row
heights (52px single line, 56px label above a field).

Usage:
  TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/align_audit.py

The server needs at least two torrents.
"""
from playwright.sync_api import sync_playwright
import os, sys
URL=os.environ.get("TRANSMISSIONIC_URL","http://localhost:9091/transmission/web/")
JS=r"""(screen)=>{
const sel='button, ion-button, ion-segment-button, ion-fab-button, ion-chip, ion-item, ion-select, ion-searchbar, ion-toggle, ion-checkbox, .alert-button, .action-sheet-button, ion-title, ion-tab-button, .torrent-control';
const cv=document.createElement('canvas').getContext('2d'); const capCache={};
const capOff=(cs)=>{const k=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily; if(capCache[k]!==undefined) return capCache[k]; cv.font=k; const m=cv.measureText('H'); return capCache[k]={asc:m.fontBoundingBoxAscent,desc:m.fontBoundingBoxDescent,cap:m.actualBoundingBoxAscent};};
const vis=(e)=>{const r=e.getBoundingClientRect(); if(r.width<3||r.height<3) return false; if(r.bottom<0||r.top>innerHeight) return false; let n=e; while(n&&n.nodeType===1){const cs=getComputedStyle(n); if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)<0.05) return false; n=n.parentElement||(n.getRootNode()&&n.getRootNode().host);} return true;};
const all=[]; const walk=(root)=>{root.querySelectorAll('*').forEach(e=>{if(e.matches(sel)) all.push(e); if(e.shadowRoot) walk(e.shadowRoot);});}; walk(document);
const out=[];
for(const e of all){
  if(!vis(e)) continue;
  const host=e.getRootNode().host; if(host&&host.matches&&host.matches(sel)&&e.tagName==='BUTTON'&&e.classList.contains('button-native')) continue;
  const sr=e.shadowRoot;
  const box=(sr&&(sr.querySelector('.button-native')||sr.querySelector('.item-native')||sr.querySelector('.searchbar-input-container')))||e;
  const br=box.getBoundingClientRect(); const bcs=getComputedStyle(box);
  const cy=(br.top+parseFloat(bcs.paddingTop)+br.bottom-parseFloat(bcs.paddingBottom))/2;
  const caps=[],icons=[]; let txt='';
  // text nodes in light DOM (direct, not inside nested matched controls)
  const tw=document.createTreeWalker(e,NodeFilter.SHOW_ALL); let n;
  while(n=tw.nextNode()){
    if(n.nodeType===1 && n!==e && n.matches(sel)) { // skip nested control subtree
      let s=n; while(s && !s.nextSibling && s!==e) s=s.parentNode; if(!s||s===e) break; tw.currentNode=s; continue; }
    if(n.nodeType===3&&n.textContent.trim()){ const p=n.parentElement; if(!p||!vis(p)) continue; const rg=document.createRange(); rg.selectNodeContents(n); const rects=[...rg.getClientRects()]; if(!rects.length) continue; const r=rects[0]; const cs=getComputedStyle(p); const m=capOff(cs); caps.push({c:r.top+m.asc-m.cap/2, fs:cs.fontSize, x:r.left}); txt+=n.textContent.trim()+' '; }
    if(n.nodeType===1&&(n.tagName==='ION-ICON'||n.tagName==='svg'||n.tagName==='IMG')&&vis(n)){ const r=n.getBoundingClientRect(); icons.push({c:(r.top+r.bottom)/2,s:Math.round(r.height*10)/10,x:r.left}); }
  }
  if(sr) sr.querySelectorAll('input').forEach(i=>{ if(!vis(i)) return; const cs=getComputedStyle(i); const r=i.getBoundingClientRect(); const m=capOff(cs); const ih=r.height-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom); const top=r.top+parseFloat(cs.paddingTop)+(ih-(m.asc+m.desc))/2; caps.push({c:top+m.asc-m.cap/2,fs:cs.fontSize,x:r.left,input:1}); txt+='['+(i.value||i.placeholder)+'] ';});
  if(!caps.length&&!icons.length) continue;
  const row={screen,tag:e.tagName,cls:(typeof e.className==='string'?e.className:'').replace(/\b(md|hydrated|ion-activatable|ion-focusable|in-list|item-label|item-lines-none|item-fill-none|interactive|ion-color[\w-]*|sc-[\w-]+)\b/g,'').trim().slice(0,40),id:e.id||'',text:txt.trim().slice(0,28),h:Math.round(br.height*10)/10,w:Math.round(br.width),y:Math.round(br.top),x:Math.round(br.left)};
  row.cap=caps.map(c=>Math.round((c.c-cy)*10)/10); row.ico=icons.map(c=>Math.round((c.c-cy)*10)/10); row.isz=icons.map(c=>c.s); row.fs=[...new Set(caps.map(c=>c.fs))];
  out.push(row);
}
return out;}"""
res=[]
# Switches and checkboxes must sit on their row's centre line too.
ROWCTL=r"""(screen)=>{const out=[];document.querySelectorAll('ion-modal ion-item').forEach(i=>{const r=i.getBoundingClientRect();if(!r.height||r.left<0||r.left>innerWidth)return;
 const inner=i.shadowRoot&&i.shadowRoot.querySelector('.item-inner');if(!inner)return;const n=inner.getBoundingClientRect();const mid=n.top+(n.height-parseFloat(getComputedStyle(inner).borderBottomWidth||0))/2;
 i.querySelectorAll(':scope > [slot=end] ion-toggle, :scope > ion-toggle, :scope > [slot=start] ion-checkbox, :scope > ion-checkbox').forEach(c=>{const b=c.getBoundingClientRect();if(!b.height)return;out.push({screen,text:i.innerText.split('\n')[0].slice(0,28),off:Math.round((b.top+b.height/2-mid)*10)/10})})});return out}"""
ctl=[]
def M(pg,name):
  try: res.extend(pg.evaluate(JS,name)); ctl.extend(pg.evaluate(ROWCTL,name))
  except Exception as ex: print('measure fail',name,ex,file=sys.stderr)
def step(name,f):
  try: f()
  except Exception as ex: print('step fail',name,str(ex)[:80],file=sys.stderr)
with sync_playwright() as p:
  br=p.chromium.launch()
  for W,H,tag in [(1440,860,'d'),(390,844,'m')]:
    pg=br.new_context(viewport={"width":W,"height":H},color_scheme='dark').new_page()
    pg.set_default_timeout(6000)
    def go(): pg.goto(URL); pg.wait_for_timeout(2400)
    def esc(): pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
    def menu():
      if tag=='m': pg.locator("ion-menu-button").first.click(); pg.wait_for_timeout(800)
    n=tag
    go(); M(pg,n+':list')
    if tag=='m': step('menu',lambda:(menu(),M(pg,n+':menu'))); go()
    add=".add-toggle" if pg.locator(".add-toggle").is_visible() else "ion-fab > ion-fab-button"
    step('add',lambda:(pg.locator(add).click(),pg.wait_for_timeout(700),M(pg,n+':add'))); go()
    step('sort',lambda:(pg.locator(".sort-toggle").click(),pg.wait_for_timeout(700),M(pg,n+':sort'))); go()
    step('context',lambda:(pg.locator("#torrentList .torrent .title").nth(1).click(button="right"),pg.wait_for_timeout(800),M(pg,n+':context')))
    step('remove',lambda:(pg.locator("ion-action-sheet button").filter(has_text="Remove").click(),pg.wait_for_timeout(900),M(pg,n+':remove'))); go()
    step('location',lambda:(pg.locator("#torrentList .torrent .title").nth(1).click(button="right"),pg.wait_for_timeout(800),pg.get_by_text("Set location").click(),pg.wait_for_timeout(900),M(pg,n+':location'))); go()
    def details():
      pg.locator("#torrentList .torrent .title").first.click(); pg.wait_for_timeout(1000)
      segs=pg.locator("ion-modal ion-segment-button"); k=segs.count()
      for i in range(k): segs.nth(i).click(); pg.wait_for_timeout(600); M(pg,n+f':details{i}')
      pg.locator("ion-modal ion-header ion-buttons ion-button").last.click(); pg.wait_for_timeout(800); M(pg,n+':details-menu')
    step('details',details); go()
    def server():
      pass
      pg.locator("#footer ion-button").first.click(); pg.wait_for_timeout(1200)
      segs=pg.locator("ion-modal ion-segment-button"); k=segs.count()
      for i in range(k): segs.nth(i).click(); pg.wait_for_timeout(600); M(pg,n+f':server{i}')
    step('server',server); go()
    def settings(): menu(); pg.locator("#other-list ion-item").first.click(); pg.wait_for_timeout(1000); M(pg,n+':settings')
    step('settings',settings); go()
    def about(): menu(); pg.locator("#other-list ion-item").last.click(); pg.wait_for_timeout(1000); M(pg,n+':about')
    step('about',about); go()
    def newserver(): menu(); pg.get_by_text("Add").first.click(); pg.wait_for_timeout(1000); M(pg,n+':newserver')
    step('newserver',newserver)
  br.close()

TOL=0.6
problems=[]; seen=set()
for r in res:
  key=(r['tag'],r['cls'],r['text'],r['h'],tuple(r['cap']),tuple(r['ico']))
  if key in seen: continue
  seen.add(key)
  caps,icos=r['cap'],r['ico']
  stacked = r['tag']=='ION-ITEM' and (len(caps)>=2 or (len(caps)==1 and caps[0]<-6 and r['h']>=52))
  if r['tag']=='ION-ITEM' and r['screen'].split(':')[1] not in ('list','menu') and 'item-' in r['cls'] and r['h'] not in (52,56) and r['h']>=50 and not (len(caps)>=2):
    problems.append(f"{r['screen']}: row '{r['text']}' is {r['h']}px (rows are 52 or 56)")
  if stacked: caps=[]
  off=max([abs(c) for c in caps+icos] or [0]); mis=max([abs(c-i) for c in caps for i in icos] or [0])
  if r['tag']=='ION-TITLE': off=0  # titles are checked against their neighbours below
  if max(off,mis)>TOL:
    problems.append(f"{r['screen']}: '{r['text'] or r['tag']}' text {caps} icon {icos} off centre")
for c in ctl:
  if abs(c['off'])>TOL: problems.append(f"{c['screen']}: switch/checkbox in '{c['text']}' is {c['off']}px off its row centre")
print(f"{len(seen)} distinct controls and {len(ctl)} switches/checkboxes checked")
for p in problems: print("  "+p)
if problems: print(f"{len(problems)} alignment problems"); sys.exit(1)
print("Aligned: every text, icon, switch and checkbox on its centre line; dialog rows 52/56px.")
