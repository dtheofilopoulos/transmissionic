# Design system

Transmissionic follows a lean, 5S approach to its interface: keep only what's needed, put everything in a fixed order, polish it, standardise it, and keep it that way. Every value below lives as a token in `src/theme/modern.css`; components use the tokens, never their own numbers.

## Type

One family: **Manrope** (variable, bundled, includes Greek). Five sizes only:

| Token         | Size | Use                                        |
| ------------- | ---- | ------------------------------------------ |
| `--t-label`   | 12px | Section headings, in capitals              |
| `--t-meta`    | 13px | Secondary text, field labels, counts       |
| `--t-control` | 14px | Buttons, menus, inputs                     |
| `--t-body`    | 15px | List rows, dialog fields                   |
| `--t-title`   | 18px | Page, dialog and alert titles              |

## Corners

| Token      | Radius | Use                                                    |
| ---------- | ------ | ------------------------------------------------------ |
| `--r-sm`   | 5px    | Small controls (checkboxes)                            |
| `--r`      | 10px   | Controls: buttons, inputs, menu items, rows, toggles' knob area |
| `--r-lg`   | 14px   | Panels: dialogs, popovers, menus, toasts, the + button, the logo |
| `--r-pill` | 999px  | Progress bars, toggles, counters                       |

## Heights

Two control heights only: **36px** (`--h-control`) for buttons, inputs, icon buttons and sidebar rows; **40px** (`--h-row`) for rows inside menus: sort, right-click, the + options and their labels (all labels share one width).

Dialog rows have two heights: **52px** for a single line (toggle, dropdown, checkbox) and **56px** for a label above a value or field (18px label, 37px field or 21px value). Small dialogs (confirmations, magnet, set location) are 480px wide with content 25px in; their rows are a 56px field row, a 48px checkbox row and a 60px button row.

## Spacing

4px grid: `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 16, `--s5` 24. Page content uses one 24px margin on the left and 20px on the right, so every left edge (title, play buttons, status bar icons) and every right edge (search, progress bars, Sort, + button) lines up.

## Colour

Dark theme: a 12-step blue scale generated in OKLCH (hue 265), evenly spaced in lightness: background `#0a1224`, sidebar `#0d162b`, rows `#111b31`, raised `#162139`, hairlines `#222d45`, text `#eff4fc`, secondary text `#9da8be`. Accent and status colours share lightness and chroma: accent `#7598fe`, success `#43d59a`, warning `#fcbf3c`, danger `#fd6a76`.

Light theme: white surfaces, sidebar `#f6f7fb`, slate text `#0f172a`, secondary `#64748b`, accent `#4a6cf7`.

Torrent state colours: downloading green, seeding blue, checking amber, error red, stopped grey.

## Logo

The **swarm ring**: twelve torrent pieces around a 2×2 cluster of pieces. Downloaded pieces are solid and shift from deep to light blue around the ring (`#4c69ee` → `#86a1ff`); missing pieces are outlines; the piece arriving now is orange (`#ff8a4c`), linked by three dots to the orange peer sending it. A hairline orbit carries three peers. Flat colour, one corner radius, no gloss.

* `logo.svg` is the full mark (About, empty list, README, and the source of `favicon.png`).
* `favicon.svg` is the small cut for 16–40px (browser tab, sidebar): eight solid pieces around one square.
* `apple-touch-icon.png` is the full mark on a dark navy tile (`#0d162b`), full-bleed; iOS rounds it.

## Layout

Edges are exact, not approximate:

* Main screen: the list is a panel with a 14px corner and a hairline border, 8px from the window edges, on the canvas colour the sidebar shares. Content sits 24px inside the panel (play buttons, sizes, progress bars, header and status bar icons). On phones the panel fills the screen and the + button sits 24px from the edges.
* The brand lines up with the panel header and the sidebar footer with the panel status bar.
* Sidebar: brand, headings and icons on 24px; labels on 56px; counts and the tracker caret end 12px inside the rows. The logo is centred on the icon column.
* Dialogs: one content column 32px in from each side. The back arrow starts on it, the action icon ends on it, the title follows the arrow by 16px, row dividers end where toggles and fields end, and tabs bleed to both edges.
* Text is centred on its cap height and icons on their box, on the same line as their neighbours.


Header: page title with the torrent count, then search, Add, sort and the light/dark switch. Sidebar: servers, trackers, filters (situational ones appear only when needed), Settings and About side by side at the bottom, aligned with the status bar. Status bar: server settings, alternative speed, server information, live speeds and statistics.

## Components

- **Toggles:** 40×22 pill, 18px white knob, 2px inset, accent when on.
- **+ button:** 56×56; options 40×40 on the same axis, 8px apart; labels 28px tall, 8px to the left.
- **Dialogs:** 480px wide (phone: screen width minus 32px), rounded input, normal-case buttons with the confirm action filled.
- **Overlays:** dimmed and blurred background behind dialogs, menus and panels; small popovers stay undimmed.
- **Motion:** light/dark crossfade, shimmer on bars that are receiving data; all motion off when the system asks for reduced motion.

## Keeping it consistent

`tools/ui_audit.py` opens every screen, menu and dialog at desktop and phone sizes, reads the computed style of every visible element and fails on any font, text size, corner or capitalisation outside these rules. Run it before each release. `tools/align_audit.py` does the same for alignment: it fails if any text or icon is more than 0.6px off its box centre or a dialog row is not 52 or 56px.
