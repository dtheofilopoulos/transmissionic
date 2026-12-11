<p align="center">
  <img src="public/assets/icon/logo.svg" width="88">
</p>
<h3 align="center">Transmissionic</h3>

<p align="center">
  A modern web interface for the <a href="https://transmissionbt.com/">Transmission</a> BitTorrent daemon, made for Synology NAS.<br>
  It installs and updates itself on your NAS, and you manage your torrents from any browser, on desktop or phone.
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/release/dtheofilopoulos/Transmissionic?label=Release&cacheSeconds=600">
  <img src="https://img.shields.io/github/downloads/dtheofilopoulos/Transmissionic/total?label=Downloads&cacheSeconds=600">
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" width="100%" alt="Transmissionic in dark and light mode, on a desktop and a phone">
</p>

----

**Contents:** [Features](#features) · [Install on Synology](#install-on-synology) · [Other installs](#other-installs) · [Updates](#updates) · [Using it](#using-it) · [Configuration](#configuration) · [VPN](#vpn) · [Changelog](#changelog) · [Development](#development)

# Features

**Interface**
* Clean, modern design with dark and light themes and a one-click switch, on desktop and phone: the torrent list floats as one rounded panel beside the sidebar
* Command bar (`Ctrl` `K`) to run any action or jump to any torrent, and full keyboard control of the list
* Piece map of each torrent, with the pieces arriving right now highlighted
* Live speed graph in the status bar
* Peers map: where the peers of a torrent are, by country

**Torrents**
* Add from files (drag & drop anywhere), magnet links or URLs
* Shows free disk space when adding, and warns when a torrent won't fit
* Remembers your download directories and pre-fills the last one used
* Start, stop, verify, reannounce, move and delete one torrent or many (Shift-click selects a range)
* Bulk changes for a selection: add, remove or replace labels, set the priority, move to the top or bottom of the queue. Filter by state, tracker or label, then Select all to act on just those
* Choose and rename files, edit trackers, see peers with country flags
* Search, filter by state, tracker or label, and sort by name, progress, status, speed, size and more
* Labels: tag torrents (also when adding them) and filter by label from the sidebar
* Tracker health: every tracker across all torrents, which ones fail, and removing the failing ones in one go

**Server**
* Manage several Transmission servers, with a connection status at a glance
* Server settings including seeding queue, default trackers, login protection and scripts
* Bandwidth groups: shared speed limits you create and assign torrents to
* Alternative speed schedule on a week grid: tap the days, see the hours
* NordVPN status and controls (on/off, fastest server or a country of your choice) with the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package
* With that package, also: **RSS feeds** checked on the NAS (Settings → On the NAS), with a live preview of what each feed's rules would download, and **Update now** to install a new version of this web UI from the About page
* And: **automatic setup** of Prowlarr, Jackett, Radarr, Sonarr and Jellyfin, **Jellyfin sorting** and **pause while streaming**, **cleanup rules**, **cross-seed**, **leftover files**, **create a torrent**, **backups**, **logs**, **search** for torrents through Prowlarr or Jackett and for **movies and TV through Radarr and Sonarr**, **usage history**, **Siri Shortcuts**, a **widget page**, and **notifications on your phone or computer** straight from the NAS
* Port check for IPv4 and IPv6 separately, with UPnP / NAT-PMP port forwarding and advice when the port is closed
* Transmission 4.1: download in order, and a choice of µTP/TCP connections

**Synology**
* Made for Synology NAS on DSM 7 (for example the DS720+); works with any Transmission 4.0 or 4.1 server
* Installs and updates itself from Task Scheduler

# Install on Synology

The updater script installs the Web UI into the Transmission package's web folder and keeps it up to date, so you never copy files by hand. Remote access must be [enabled](https://github.com/transmission/transmission/blob/main/docs/Web-Interface.md#enabling-the-web-interface) in Transmission's settings.

1. In DSM, open **Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script**.
2. **General:** name it `Transmissionic updater`, user **root**.
3. **Schedule:** run daily, repeat **every hour**, so new versions arrive within an hour.
4. **Task Settings → User-defined script:**
   ```sh
   curl -fsSL https://raw.githubusercontent.com/dtheofilopoulos/Transmissionic/main/scripts/webui-updater.sh | sh
   ```
5. Select the task and click **Run** once to install now, then open `http://<nas-ip>:9091/transmission/web/` and reload the page.

The script finds the web folder Transmission actually serves by itself, in Transmission's own search order. If a copy of the default web UI sits in front of Transmissionic (in Transmission's home folder after an update, for example), it is archived as `public_html.stock-<date>` and Transmission is restarted; a `.keep-original` file next to that folder prevents this. To choose the folder yourself, put it in front of `sh`. Over SSH, run it as root by adding `sudo` before `WEBUI_DIR=...`:

```sh
curl -fsSL https://raw.githubusercontent.com/dtheofilopoulos/Transmissionic/main/scripts/webui-updater.sh | WEBUI_DIR=/usr/share/transmission/public_html sh
```

For Transmission in Docker, the web UI is also published as a container image on GitHub Packages. Running it copies Transmissionic into a folder; point the Transmission container's `TRANSMISSION_WEB_HOME` at that folder:

```sh
docker run --rm -v /volume1/docker/transmission/webui:/out ghcr.io/dtheofilopoulos/transmissionic
```

Run it again (or pull `:latest` on a schedule) to update. For Transmission in Docker, use a folder on a mounted volume and point the container's `TRANSMISSION_WEB_HOME` at it, otherwise the Web UI is lost when the container is recreated.

## NordVPN

With the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package installed, a shield in the status bar shows whether Transmission is protected; click it to turn the VPN on or off, and to use the fastest server near you or a country you choose (choosing one connects to it straight away). The updater task above also starts that package's root helper, so it needs no setup of its own.

# Other installs

Download `Transmissionic-webui-[version].zip` from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) and unzip it. Remote access must be [enabled](https://github.com/transmission/transmission/blob/main/docs/Web-Interface.md#enabling-the-web-interface) in Transmission's settings. Then use one of these:

### Environment variable

Set an [environment variable](https://github.com/transmission/transmission/blob/main/docs/Environment-Variables.md) named `TRANSMISSION_WEB_HOME` to the path of the extracted folder:

```bash
export TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
```

> **Debian / systemd:** setting `TRANSMISSION_WEB_HOME` in `/etc/profile` has no effect on the `transmission-daemon` service. Add it to the service instead with `sudo systemctl edit transmission-daemon`:
> ```ini
> [Service]
> Environment=TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
> ```
> then `sudo systemctl restart transmission-daemon`.

### Replace Transmission's web folder

Copy the content of the extracted folder into Transmission's `public_html` folder (called `web` on older versions). Save the current one first if you want to switch back.

| System  | Folder |
| ------- | ------ |
| Windows | `C:\Program Files\Transmission\public_html` |
| Linux   | `/usr/share/transmission/public_html` |
| macOS   | `/Applications/Transmission.app/Contents/Resources/public_html` |

# Updates

`scripts/webui-updater.sh` checks this repository's latest release and installs it if it's newer. It never asks questions, so it's safe for cron or Synology's Task Scheduler.

* The first time, it keeps a copy of Transmission's own web UI in `<web folder>.original`. Run it with `--restore` to switch back.
* `--check` only reports whether an update is available, `--force` reinstalls.
* A customised `default.json` is kept across updates.
* It writes `updater.json` next to the Web UI. The **About** page uses it to show that automatic updates are on and when they last ran.

The Web UI also checks GitHub for new releases (at most every 6 hours, also while the page stays open; can be turned off in Settings), shows a notification once per version, and puts a dot on the About icon in the header until you update. A web page can't write files on the server by itself, so installing is done by the script, or, with the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package installed (2.0 or later), by its helper: **About → Update now** (also offered in the update notification) installs the new version on the NAS and reloads the page.

# Using it

You don't need to enter server details: they are detected from the Web UI's address.

## Keyboard

Press `Ctrl` `K` (`Cmd` `K` on a Mac) for the command bar: type to find any action, filter, sort order or torrent, then press `Enter`.

| Keys                         | Action                                    |
| ---------------------------- | ----------------------------------------- |
| `Ctrl` `K`                   | Command bar                               |
| `/`                          | Search                                    |
| `↑` `↓` or `K` `J`           | Move through the list                     |
| `Home` `End` `PgUp` `PgDn`   | Jump through the list                     |
| `Enter`                      | Open the torrent                          |
| `Space`                      | Start or stop the selection (or the torrent you're on) |
| `Delete`                     | Remove the selection (asks first; without its files, Undo for 5 seconds) |
| `X`                          | Select or deselect the torrent you're on  |
| `Shift` `↑` `↓`              | Extend the selection                      |
| `Shift` `Click`              | Select a range                            |
| `Ctrl` `Click`               | Add to or remove from the selection       |
| `Ctrl` `A`                   | Select all                                |
| `Esc`                        | Clear the selection                       |
| `Alt` `T` / `M` / `U`        | Add a torrent file / magnet / URL         |
| `Alt` `F`                    | Search (with NordVPN Transmission)        |
| `Ctrl` `Alt` `S`             | Search the list                           |
| `Alt` `1`-`9`                | Select filter                             |
| `Alt` `S` / `C` / `I` / `A`  | Settings / server configuration / server information / about |
| `Alt` `N`                    | New server                                |
| `Ctrl` `Alt` `T`             | Toggle side menu                          |
| `Ctrl` `→` `←`               | Next / previous tab                       |
| `?`                          | Keyboard shortcuts                        |

## Bookmarklet

A [bookmarklet](https://en.wikipedia.org/wiki/Bookmarklet) sends magnet and torrent links from any page to the Web UI. Open the Web UI's Settings (the gear in the header) and drag its button into your bookmarks bar.

Select a magnet link or a hash before clicking the bookmarklet, or it looks for a clickable magnet or torrent link on the page.

On a phone:
1. Long-press the bookmarklet button and select "Copy link address".
2. Add the current page to your favourites and edit the bookmark.
3. Replace the address with the one you copied and name it "Download with Transmissionic".
4. Go to a torrent page.
5. Tap the address bar, search for "Download with Transmissionic" and select the bookmark. ([Screenshot](https://i.imgur.com/xcFA4Ez.png))

## Opening magnet links

The Web UI can open magnet links directly, but browsers only allow this over HTTPS or from localhost ([browser support](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/registerProtocolHandler#browser_compatibility)). For HTTPS you need a reverse proxy, for example [nginx](https://discourse.osmc.tv/t/guide-transmission-web-in-ssl-https-using-nginx-as-a-reverse-proxy/22549). The bookmarklet works without it.

# Configuration

Settings are stored in the browser, but you can set the defaults for everyone by creating a `default.json` file in the Web UI's root folder:

| Key                    | Type          | Description                           | Default |
| ---------------------- | ------------- | ------------------------------------- | ------------------------ |
| colorScheme            | `string`      | `light` or `dark`                     | System default |
| language               | `string`      | An ISO 639-1 language code, example: `en-US` | System default |
| orderBy                | `string`      | `name`, `addedDate`, `sizeWhenDone`, `uploadRatio`, `uploadedEver`, `rateUpload`, `activityDate`, `queuePosition`, `percentDone`, `status`, `rateDownload` or `downloadDir` | `addedDate` |
| reverse                | `boolean`     | Reversed ordering                     | `true` |
| useBits                | `boolean`     | Display speed in bit/s                | `true` |
| expandMenu             | `boolean`     | Expand side menu on large screens     | `true` |
| searchByName           | `boolean`     | Search torrents by name               | `true` |
| searchByDirectory      | `boolean`     | Search torrents by download directory | `true` |
| ipFlags                | `boolean`     | Display peer flags                    | `false` |
| openMagnetLinks        | `boolean`     | Open magnet links with Transmissionic | `false` |
| rememberSelectedPreset | `boolean`     | Remember the selected preset when adding torrents | `false` |
| compactMode            | `boolean`     | Compact torrent list                  | `false` |
| rememberDownloadDir    | `boolean`     | Remember download directories and pre-fill the last one used | `true` |
| checkForUpdates        | `boolean`     | Check GitHub for new releases         | `true` |
| showTrackerList        | `boolean`     | Always show the list of trackers in the side menu | `false` |
| refreshInterval        | `number`      | Refresh interval in seconds           | `5` |
| timeout                | `number`      | Connection timeout in seconds         | `10` |
| servers                | `array`       | Default servers (see below)           | `[]` |

Server object:

| Key      | Type          | Description                                |
| -------- | ------------- | ------------------------------------------ |
| name     | `string`      | Name to display                            |
| host     | `string`      | Hostname or IP address of Transmission RPC |
| path     | `string`      | Path of Transmission RPC                   |
| port     | `number`      | Port of Transmission RPC                   |
| https    | `boolean`     | Use HTTPS                                  |

Example:

```json
{
  "colorScheme":"dark",
  "language":"en",
  "orderBy":"name",
  "reverse":false,
  "ipFlags":true,
  "refreshInterval":10,
  "timeout":20,
  "servers":[
    {
      "name":"My server",
      "host":"transmission.myserver.com",
      "path":"/my/transmission/rpc",
      "https":true
    }
  ]
}
```

# VPN

The Web UI only controls Transmission; a VPN has to be set up on the machine Transmission runs on. On a Synology NAS, for example with NordVPN:

1. In your Nord Account, open **NordVPN → Manual setup → Service credentials** and note the service username and password (they are *not* your Nord login), then download an OpenVPN (UDP) `.ovpn` file for a server.
2. In DSM, open **Control Panel → Network → Network Interface → Create → Create VPN profile → OpenVPN (via importing a .ovpn file)**, enter the service credentials and import the `.ovpn` file.
3. Enable **Use default gateway on remote network** and **Reconnect when the VPN connection is lost**, then **Connect**.

This sends all of the NAS's internet traffic through the VPN, not just Transmission's.

# Changelog

**2.7.1**

* The VPN panel's health line is now one icon beside Protected (tap it for the checks); only a problem takes a line
* The VPN and speed panels sit centred on phones

**2.7.0**

* A health line in the VPN panel: everything is fine, or the one thing to fix and where (with NordVPN Transmission 2.6)
* Sorting & cleanup and RSS feeds ask before unsaved changes are lost however you leave (Esc, Android back, tapping beside them)
* A 15% smaller first download: built with Vite, dates and durations by the browser itself, tabs swiped with native scrolling, the torrent-file reader loaded when first needed
* A Package stops log, to find out how a DSM update stops the package

**2.6.0**

* Starts at once on later visits, and opens even when the NAS can't be reached (over https: QuickConnect or your own certificate)
* Filters as chips under the header on phones; a long press selects; start and stop show at once
* Search ignores accents and word order and marks what it found; names sort naturally (2 before 10)
* Shortcuts sheet (`?`); share a magnet link to the app on Android, open .torrent files and magnet links with the installed app
* Accessibility: zoom allowed, labelled list and buttons, messages read out, high-contrast and forced-colours support

**2.5.2**

* Faster: the list shows about a third sooner, and an idle list does almost no work; a smaller download (the chart loads when first opened)
* After the phone was away, the whole list is fetched again; folder suggestions and side-menu trackers no longer shrink; label and priority edits no longer blank the list
* Fixes: Backups could save before its settings had loaded; reconnecting to the same server keeps the selection and a pending Undo; a 32-character hash can be pasted

**2.5.1**

* The tick saves and closes: Settings, Sorting & cleanup, Backups, Server configuration and Server details close once saved (and stay open when a save is refused)
* Back up now saves a newly typed folder first

**2.5.0**

* Check for leaks in the VPN panel; saved API keys show their last four characters; a low-disk guard and "Removed in the last two weeks" with Put back in Sorting & cleanup (with NordVPN Transmission 2.5)
* Undo after removing a torrent (when its files stay); pull down to refresh; Paste from clipboard in the Add menu (on https)
* The list comes back by itself after the NAS was unreachable; settings are kept when you leave the page; a question before unsaved changes are lost
* Shortcuts work on a Greek keyboard; `Alt` `F` opens Search; touch targets of at least 44 px; readable green and amber text in light mode; one icon style
* Many fixes: see the release notes

**2.4.1**

* Search and Create a torrent in the Add menu; RSS feeds, Sorting & cleanup and Backups in Settings → On the NAS; Leftover files in Sorting & cleanup; Usage in the statistics panel; Logs on the About page
* Sorting & cleanup only shows the services that run on the NAS or are set up

**2.4.0**

* With NordVPN Transmission 2.4: Find automatically (Prowlarr, Jackett, Radarr, Sonarr, Jellyfin), torrents the tracker no longer has, stuck downloads, tracker rules, library-aware cleanup, cross-seed, AdGuard DNS
* Leftover files, Create a torrent, Backups and Logs pages; choose a NordVPN server by measured speed
* Settings → Torrent rows: what each row shows; a speed graph in torrent details; Home Screen icon shortcuts
* About as an "i", even header spacing, one icon style, centred dialog buttons, clearer connection errors

**2.3.3**

* About is an "i" in the header, level with the other icons and evenly spaced

**2.3.2**

* Phones: the field you type in stays above the keyboard, in Settings and everywhere else

**2.3.1**

* A dot on the About icon while an update is available; the page checks again every few hours while it stays open

**2.3.0**

* With NordVPN Transmission 2.3: Movies and TV in Search, through Radarr and Sonarr (poster, year, summary; tap to add and search), set up under Sorting & cleanup

**2.2.2**

* Settings and About are icons in the header, next to the light/dark switch, instead of at the bottom of the side menu
* Fix: the list's search box showed "[object Object]" in English and Greek

**2.2.1**

* Updater: finds the web folder Transmission actually serves, and archives a default web UI that hides Transmissionic

**2.2.0**

* Notifications on this device from the NAS (Settings → This device), and an icon badge with the number of active downloads
* Web app manifest and icons for the Home Screen

**2.1.0**

* With NordVPN Transmission 2.1: Sorting & cleanup (Jellyfin sorting, pause while streaming, cleanup rules), Search (Prowlarr, Jackett), Usage history, Siri Shortcuts and a widget page

**2.0.3**

* Battery: no polling while the page is in the background; catches up on return
* Fix: a timer left running 20 times a second after each Add Torrent screen; another that could poll forever
* Faster filters and selections with thousands of torrents

**2.0.2**

* Phones: swipe right anywhere on the list to open the side menu, swipe left to close it

**2.0.1**

* One logo everywhere: side menu, browser tab and home-screen icon match the About page (and NordVPN Transmission)

**2.0.0**

* Update now: with NordVPN Transmission 2.0, a new version installs on the NAS from the About page or the update notification, and the page reloads into it
* RSS feeds (side menu → Automation, or the command bar), checked on the NAS even with this page closed: words to look for and to skip, or a regular expression, a download folder and how often to check, with a live preview that follows your rules as you type
* Bulk changes for a selection: labels (add, remove or replace), priority, top or bottom of the queue
* Accessibility: readable contrast for links, labels and error text, names for every icon-only button, and icons that screen readers skip as decoration
* Browser checks on every change (layout, script errors, accessibility) against a real Transmission, on desktop and phone, light and dark

**1.9.6**

* Dialogs: Cancel and OK side by side at the bottom right at a comfortable size on every device (on iPhone they were full-width bars stacked on top of each other)
* Side menu on phones: its header lines up with the page header, logo level with the header icons

**1.9.5**

* Alignment pass on phone and desktop: titles no longer run into the back button on iPhone, tabs share the width evenly (all five fit on a phone), every row, dropdown, switch, footnote and edge icon sits on the same lines

**1.9.4**

* NordVPN: a Fastest server switch; turn it off to choose a country, which connects to it straight away (and turns the VPN on)
* NordVPN: Switch server and All settings removed; choosing is all it takes
* NordVPN: the server's flag, how long you've been connected and how much has gone through the VPN (NordVPN Transmission 1.3.2)

**1.9.3**

* NordVPN controls work with the browser's own Transmission login, and All settings opens already signed in
* The shield says Protected only when Transmission's own traffic is on the VPN (NordVPN Transmission 1.3.0)
* VPN switching never gets stuck, and status checks stay calm when the NAS can't be reached
* Updater: installs in one step, rolls back properly, and keeps the original web interface after `--restore`

**1.9.2**

* Choosing a NordVPN country switches to it straight away ("Switching to …"), no need to press Switch server
* A note under Port forwarding explains it has no effect while the VPN is on

**1.9.1**

* NordVPN on/off and Switch server work through a login proxy in front of Transmission (the proxy forwards `/vpn/` to the VPN helper)
* NordVPN switch shows "Connecting…" / "Turning off…" and no longer flips back while the change happens; the country picker always lists NordVPN's countries, named in the interface language
* Switches in Server settings and elsewhere line up on iPhone and iPad
* Click the status bar speeds to switch between Mb/s and MB/s
* Taller, wider box for pasting magnet links
* Download folder prefilled from Transmission's setting; relative paths caught before they reach Transmission

**1.9.0**

* New logo, and Sort moved into the header
* Redesigned interface on a lean design system: Manrope font, five text sizes, consistent corners and spacing ([DESIGN.md](DESIGN.md)), with exact alignment throughout
* Modern dark theme on an OKLCH blue scale, matching light theme, and a light/dark switch with a smooth crossfade
* Blurred background behind dialogs and menus; new toggles, menus, sort list and floating + button; SVG icons
* Progress bars coloured by state, with a moving highlight while downloading
* The sidebar shows only the filters you need; errors stand out in red
* Torrent list as a floating rounded panel on a quiet canvas, with an Add button in the header (the + button stays on phones)
* Command bar and full keyboard control; Shift-click range selection; start, stop and remove buttons for a selection
* Labels (when adding, per torrent, and as a sidebar filter), bandwidth groups, and a tracker health view that can remove failing trackers
* Peers map in the torrent details
* Alternative speed days on a week grid; fixes the days being mapped wrongly
* Tracker names show again on Transmission 4
* Click the speeds in the status bar to switch between Mb/s and MB/s
* Download folder prefilled from Transmission's setting when adding or moving torrents; a relative path is caught before it reaches Transmission
* NordVPN status in the status bar, with controls, for the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package; the updater task also starts that package's helper
* The port check tests IPv4 and IPv6 separately, applies unsaved port settings first and explains a closed port
* Piece map in the torrent details, and a live speed graph in the status bar
* Free disk space shown when adding, with a warning when a torrent won't fit
* Download directories are remembered per server, and the last one used is pre-filled
* Update notifications and a Synology-ready [updater script](#updates)
* More server settings (scripts, deleting .torrent files after adding) and sorting options
* Transmission 4.1: download in order (per torrent, when adding, or by default) and a choice of µTP/TCP connections
* Adding `.torrent` files works over plain HTTP; base32 magnet links work; sizes match Transmission
* Updated Greek translation
* General bug fixes

# Development

You need [Node.js](https://nodejs.org/) 22 or later. Install the dependencies and build the Web UI into the `dist` folder:

```
npm install
npm run build:webui
```

To work on it, start a development server with `npm run serve`. Your browser needs same-origin checks disabled to reach Transmission's RPC from another host, for example Chrome started with `--disable-web-security --user-data-dir=~/chromeTemp`.

The world map for the peers map is generated by `node tools/make_world_map.mjs` into `public/assets/world.json`.

Pushing a change to the app to `main` publishes the release automatically through GitHub Actions.

Before a release, check the interface against the design system in [DESIGN.md](DESIGN.md). Both checks open every screen in a browser and fail on anything off-system or misaligned; the server needs at least two torrents:

```
pip install playwright && playwright install chromium
TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/ui_audit.py
TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/align_audit.py
```

# Translations

Available in Czech, German, Austrian German, Greek, English, Chilean and Costa Rican Spanish, French, Swiss French, Hungarian, Italian, Korean, Dutch, Polish, Portuguese, Brazilian Portuguese, Russian, Slovak, Ukrainian, and simplified and traditional Chinese, thanks to their translators. The translation files are in `public/locales`. New strings fall back to English until translated.

# Credits

Based on [Transmissionic](https://github.com/6c65726f79/Transmissionic) by 6c65726f79, released under the MIT License. Country flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT). Font: [Manrope](https://github.com/sharanda/manrope) (SIL Open Font License). World map from [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas).
