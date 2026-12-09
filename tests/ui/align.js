// Measures alignment inside every visible list: right edges of end controls,
// left edges of labels, and vertical centring, and reports the outliers.
() => {
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const txt = (el) => (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const lists = [...document.querySelectorAll('ion-list, .list, ion-content')].filter(vis);
  const seen = new Set();
  for (const list of lists) {
    const items = [...list.querySelectorAll(':scope ion-item')].filter((i) => vis(i) && !seen.has(i) && i.closest('ion-list, .list, ion-content') === list);
    items.forEach((i) => seen.add(i));
    if (items.length < 1) continue;
    const ends = [], starts = [];
    for (const it of items) {
      // A floating or stacked label sits above its field: nothing to centre
      if (it.classList.contains('item-label-floating') || it.classList.contains('item-label-stacked')) continue;
      const ir = it.getBoundingClientRect();
      const end = [...it.children].filter((c) => c.getAttribute('slot') === 'end' && vis(c));
      for (const e of end) {
        const r = e.getBoundingClientRect();
        ends.push({ item: txt(it), el: e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), right: Math.round(it.getBoundingClientRect().right - r.right), dy: Math.round(((r.top + r.bottom) / 2 - (ir.top + ir.bottom) / 2) * 10) / 10 });
      }
      const lab = it.querySelector(':scope > ion-label:not([position=stacked]):not([position=floating]), :scope > ion-input, :scope > ion-select:not([slot]), :scope > ion-toggle:not([slot])');
      if (lab && vis(lab)) { const r = lab.getBoundingClientRect(); starts.push({ item: txt(it), left: Math.round(r.left - ir.left), dy: Math.round(((r.top + r.bottom) / 2 - (ir.top + ir.bottom) / 2) * 10) / 10 }); }
    }
    const mode = (arr, k) => { const c = {}; arr.forEach((a) => c[a[k]] = (c[a[k]] || 0) + 1); return +Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; };
    if (ends.length > 1) { const m = mode(ends, 'right'); ends.filter((e) => Math.abs(e.right - m) > 2).forEach((e) => out.push(`RIGHT EDGE off by ${e.right - m}px: "${e.item}" (${e.el})`)); }
    ends.filter((e) => Math.abs(e.dy) > 2).forEach((e) => out.push(`NOT CENTRED ${e.dy}px: "${e.item}" (${e.el})`));
    if (starts.length > 1) { const m = mode(starts, 'left'); starts.filter((e) => Math.abs(e.left - m) > 2).forEach((e) => out.push(`LEFT EDGE off by ${e.left - m}px: "${e.item}"`)); }
    starts.filter((e) => Math.abs(e.dy) > 3).forEach((e) => out.push(`LABEL NOT CENTRED ${e.dy}px: "${e.item}"`));
  }
  return [...new Set(out)];
}
