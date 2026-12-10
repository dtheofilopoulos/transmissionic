/**
 * Keeps text fields visible above the on-screen keyboard.
 *
 * On iPhone (Safari and the Home Screen app) the keyboard covers the page
 * instead of shrinking it, so a field low in a full-screen page such as
 * Settings ends up behind the keyboard, and the page can't scroll far enough
 * to bring it back. The visual viewport says how much the keyboard covers:
 * that much space is added at the bottom of every scrolling area, and the
 * focused field is scrolled to the middle of what is still visible.
 */
const FIELDS = "input, textarea, select, [contenteditable='true']";

export function watchKeyboard(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  let covered = 0;

  const update = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    if (kb === covered) return;
    covered = kb;
    root.style.setProperty("--keyboard-height", kb + "px");
    // Small differences are toolbars appearing, not a keyboard.
    document.body.classList.toggle("keyboard-open", kb > 80);
    if (kb > 80) reveal(document.activeElement);
  };

  const reveal = (el: Element | null) => {
    if (!el || !(el as HTMLElement).matches?.(FIELDS)) return;
    // Wait for the padding to apply and the keyboard to finish sliding in.
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      const visibleBottom = vv.offsetTop + vv.height;
      if (r.bottom > visibleBottom - 12 || r.top < vv.offsetTop + 56) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }, 250);
  };

  vv.addEventListener("resize", update);
  vv.addEventListener("scroll", update);
  document.addEventListener("focusin", (e) => { if (covered > 80) reveal(e.target as Element); });
  update();
}
