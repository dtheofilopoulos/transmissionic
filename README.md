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
* Add from files (drag & drop anywhere), magnet links or URLs, or straight away without the dialog (Settings → **Add without asking**: uses the folder and preset you'd get in the dialog; the dialog shows only if something goes wrong)
* Shows free disk space when adding, and warns when a torrent won't fit
* Remembers your download directories and pre-fills the last one used
* Start, stop, verify, reannounce, move and delete one torrent or many (Shift-click selects a range); long press (or right-click) a torrent for all of it in one menu
* Bulk changes for a selection: add, remove or replace labels, set the priority, move to the top or bottom of the queue. Filter by state, tracker or label, then Select all to act on just those
* Choose and rename files, edit trackers, see peers with country flags
* Search, filter by state, tracker or label, and sort by name, progress, status, speed, size and more
* Choose what each row shows, separately for active and finished torrents (Settings → Torrent rows), seeding time included
* Type a torrent's name in the list to jump to it
* Labels: tag torrents (also when adding them) and filter by label from the sidebar
* Tracker health: every tracker across all torrents, which ones fail, and removing the failing ones in one go

**Server**
* Manage several Transmission servers, with a connection status at a glance
* Server settings including seeding queue, default trackers, login protection and scripts
* Bandwidth groups: shared speed limits you create and assign torrents to
* Alternative speed schedule on a week grid: tap the days, see the hours
* NordVPN status and controls (on/off, fastest server or a country of your choice) with the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package
* With that package, also: **RSS feeds** checked on the NAS (Settings → On the NAS), with a live preview of what each feed's rules would download, export and import of your feeds as a file, and **Update now** to install a new version of this web UI from the About page
* And: **automatic setup** of Prowlarr, Jackett, Radarr, Sonarr and Jellyfin, **Jellyfin sorting** and **pause while streaming**, **cleanup rules**, **cross-seed**, **leftover files**, **create a torrent**, **backups**, **logs**, **search** for torrents through Prowlarr or Jackett and for **movies and TV through Radarr and Sonarr**, **usage history**, **Siri Shortcuts**, a **widget page**, and **notifications on your phone or computer** straight from the NAS
* Port check for IPv4 and IPv6 separately, with UPnP / NAT-PMP port forwarding and advice when the port is closed
* Transmission 4.1: download in order, and a choice of µTP/TCP connections

**Synology**
* Made for Synology NAS on DSM 7 (for example the DS720+); works with any Transmission 4.0 or 4.1 server
* Installs and updates itself from Task Scheduler
* With the [Transmissionist](https://github.com/dtheofilopoulos/Transmissionist) package: a sign-in page with HTTPS from your QuickConnect certificate, no sign-in at home, and Transmissionic served from its own copy, so a Transmission update never replaces it; and home and away: the app opens on the NAS's own address at home and on your public address away (your Synology DDNS name when you have one with a certificate), moving to the other one by itself when the one in use doesn't answer (Settings → Switch between home and away); the Home Screen app opens full screen, the sign-in page included; live updates (only what changed, as it changes, instead of asking every few seconds); posters and titles from Radarr/Sonarr with a Watch in Jellyfin button; and Face ID sign-in with passkeys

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

## Works offline

The app opens at once with the list as it was last seen, marked with when, while it reaches the NAS. When the NAS can't be reached, the list stays on screen; starting, pausing and adding torrents wait on the device and are sent as soon as the NAS answers again. The statistics show the free space, what the downloads under way still need (with a warning when they won't fit) and, with Transmissionist, how long the space lasts at the rate it's been filling.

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

`scripts/webui-updater.sh` checks this repository's latest release and installs it when it differs from the one installed (a rebuilt release too). It never asks questions, so it's safe for cron or Synology's Task Scheduler.

* The first time, it keeps a copy of Transmission's own web UI in `<web folder>.original`. Run it with `--restore` to switch back.
* `--check` only reports whether an update is available, `--force` reinstalls.
* A customised `default.json` is kept across updates.
* It writes `updater.json` next to the Web UI. The **About** page uses it to show that automatic updates are on and when they last ran.

The Web UI also checks GitHub for new releases (at most every 6 hours, sooner to confirm a version it already announced, also while the page stays open; can be turned off in Settings), shows a notification once per version, and puts a dot on the About icon in the header until you update. A web page can't write files on the server by itself, so installing is done by the script, or, with the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package installed (1.2 or later), by its helper: **About → Update now** (also offered in the update notification) installs the new version on the NAS and reloads the page. Opened through [Transmissionist](https://github.com/dtheofilopoulos/Transmissionist), the page comes from Transmissionist's own copy, which it keeps up to date itself; **Update now** then updates that copy.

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
| `A`-`Z` `0`-`9`              | Type a name to jump to it (`Backspace` corrects, `Esc` cancels; `J`, `K`, `X`, `/`, `?` and `Space` stay shortcuts, so for a name starting with `J`, `K` or `X` use the command bar) |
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

The Web UI can open magnet links directly, but browsers only allow this over HTTPS or from localhost ([browser support](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/registerProtocolHandler#browser_compatibility)). For HTTPS on a Synology NAS, use [Transmissionist](https://github.com/dtheofilopoulos/Transmissionist) (it serves the Web UI over HTTPS with your QuickConnect certificate); elsewhere, a reverse proxy such as [nginx](https://discourse.osmc.tv/t/guide-transmission-web-in-ssl-https-using-nginx-as-a-reverse-proxy/22549). The bookmarklet works without it.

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

The Web UI only controls Transmission; a VPN has to be set up on the machine Transmission runs on. On a Synology NAS, the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package sends only Transmission's traffic through NordVPN, with a kill switch, and adds the VPN panel to this Web UI (see [NordVPN](#nordvpn) above).

Without it, DSM's own VPN client sends all of the NAS's internet traffic through the VPN, not just Transmission's: in your Nord Account, open **NordVPN → Manual setup → Service credentials** (they are *not* your Nord login) and download an OpenVPN (UDP) `.ovpn` file; then in DSM, **Control Panel → Network → Network Interface → Create → Create VPN profile → OpenVPN (via importing a .ovpn file)**, enable **Use default gateway on remote network** and **Reconnect when the VPN connection is lost**, and **Connect**.

# Changelog

**1.9.1**

The releases are renumbered: this is the first under the new numbers, with everything from before in it.

* A redesigned interface on a lean design system ([DESIGN.md](DESIGN.md)): Manrope font, a modern dark theme and a matching light one, exact alignment on phone and desktop, touch targets of at least 44 px
* Starts at once on later visits and opens even when the NAS can't be reached; a list of thousands of torrents stays fast and an idle page does almost no work
* Command bar and full keyboard control, a shortcuts sheet, search that ignores accents and word order, filter chips on phones, a long press for a torrent's menu (remove, start, stop, move, labels…, select), Shift-click selection, bulk changes, Undo after removing a torrent
* Labels, bandwidth groups, tracker health, a peers map, a piece map and speed graphs in the torrent details
* With the [NordVPN Transmission](https://github.com/dtheofilopoulos/nordvpn-transmission) package (1.2): the VPN panel with server choice, speed tests, a leak check and a health icon; RSS feeds, Search (Prowlarr, Jackett, Radarr, Sonarr), Sorting & cleanup, Backups, Logs, Usage, notifications on this device, and Update now (with [Transmissionist](https://github.com/dtheofilopoulos/Transmissionist), notifications come from it, finished downloads included, also without NordVPN Transmission)
* Update notifications and a Synology-ready [updater script](#updates); a web UI from the old release numbers is replaced by this one automatically
* Accessibility: zoom allowed, labelled controls, messages read out, high-contrast and forced-colours support
* Transmission 4.1: download in order and a choice of µTP/TCP connections
* About: a Bitcoin address for donations, with a Copy button
* Updated Greek translation

# Development

You need [Node.js](https://nodejs.org/) 22 or later. Install the dependencies and build the Web UI into the `dist` folder:

```
npm install
npm run build:webui
```

To work on it, start a development server with `npm run serve`. Your browser needs same-origin checks disabled to reach Transmission's RPC from another host, for example Chrome started with `--disable-web-security --user-data-dir=~/chromeTemp`.

The world map for the peers map is generated by `node tools/make_world_map.mjs` into `public/assets/world.json`.

Pushing a change to the app to `main` publishes the release automatically through GitHub Actions.

`npm run typecheck` and `npm run lint` check the code (the release workflow runs both). Before a release, check the interface against the design system in [DESIGN.md](DESIGN.md). Both checks open every screen in a browser and fail on anything off-system or misaligned; the server needs at least two torrents:

```
pip install playwright && playwright install chromium
TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/ui_audit.py
TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/align_audit.py
```

# Translations

Available in Czech, German, Austrian German, Greek, English, Chilean and Costa Rican Spanish, French, Swiss French, Hungarian, Italian, Korean, Dutch, Polish, Portuguese, Brazilian Portuguese, Russian, Slovak, Ukrainian, and simplified and traditional Chinese, thanks to their translators. The translation files are in `public/locales`. New strings fall back to English until translated.

# Support

If it's useful to you, donations in Bitcoin are welcome:

`bc1qykrusqhkp6dhryfcvj2xvygavrala2yufl9a2n`

# Credits

Based on [Transmissionic](https://github.com/6c65726f79/Transmissionic) by 6c65726f79, released under the MIT License. Country flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT). Font: [Manrope](https://github.com/sharanda/manrope) (SIL Open Font License). World map from [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas).
