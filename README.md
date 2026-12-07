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
  <img src="docs/screenshots/dark.png" width="720"><br>
  <img src="docs/screenshots/light.png" width="420"> <img src="docs/screenshots/phone.png" width="150">
</p>

----

# Features

* Clean, modern interface with dark and light themes and a one-click switch, on desktop and phone
* Manage several Transmission servers, with a connection status at a glance
* Add torrents from files (drag & drop anywhere), magnet links or URLs
* Remembers your download directories and pre-fills the last one used
* Start, stop, verify, reannounce, move and delete one or many torrents
* Choose and rename files, edit trackers, see peers with country flags
* Server settings, including seeding queue, default trackers and login protection
* Search, filter by state or tracker, and sort by name, progress, status, speed, size and more
* Update notifications, and a script that keeps the Web UI up to date on your server
* Made for Synology NAS on DSM 7 (for example the DS720+); works with any Transmission 4.0 or 4.1 server

# Changelog

**1.9.0**

* New logo, and Sort moved into the header
* Redesigned interface on a lean design system: Manrope font, five text sizes, consistent corners and spacing ([DESIGN.md](DESIGN.md))
* Modern dark theme on an OKLCH blue scale, matching light theme, and a light/dark switch with a smooth crossfade
* Blurred background behind dialogs and menus; new toggles, menus, sort list and floating + button; SVG icons
* Progress bars coloured by state, with a moving highlight while downloading
* The sidebar shows only the filters you need; errors stand out in red
* Download directories are remembered per server, and the last one used is pre-filled
* Update notifications and a Synology-ready [updater script](#automatic-updates)
* More server settings (scripts, deleting .torrent files after adding) and sorting options
* Transmission 4.1: download in order (per torrent, when adding, or by default) and a choice of µTP/TCP connections
* Exact alignment and spacing throughout
* Adding `.torrent` files works over plain HTTP; base32 magnet links work; sizes match Transmission
* Updated Greek translation
* General bug fixes

# Installation

You must first [enable remote access](https://github.com/transmission/transmission/blob/main/docs/Web-Interface.md#enabling-the-web-interface) in Transmission's settings.

Download `Transmissionic-webui-[version].zip` from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page and unzip it.

### Option 1: environment variable

Set an [environment variable](https://github.com/transmission/transmission/blob/main/docs/Environment-Variables.md) named `TRANSMISSION_WEB_HOME` with the path of the extracted folder as value.

Example:
```bash
export TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
```

### Option 2: replace Transmission's web folder

> Note: On older versions of Transmission, the `public_html` folder is named `web`

Copy the content of the extracted folder to the `public_html` folder of Transmission, whose location varies depending on your operating system:

Windows

```
C:\Program Files\Transmission\public_html
```

Linux

```
/usr/share/transmission/public_html
```

macOS

```
/Applications/Transmission.app/Contents/Resources/public_html
```

Don't forget to save your current `public_html` folder if you want to switch back.

> **Debian / systemd:** setting `TRANSMISSION_WEB_HOME` in `/etc/profile` has no effect on the `transmission-daemon` service. Add it to the service instead with `sudo systemctl edit transmission-daemon`:
> ```ini
> [Service]
> Environment=TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
> ```
> then `sudo systemctl restart transmission-daemon`.

## Synology NAS

The updater script below installs the Web UI into the Transmission package's web folder and keeps it up to date, so you don't need to copy files by hand.

1. In DSM, open **Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script**.
2. **General:** name it `Transmissionic updater`, user **root**.
3. **Schedule:** run daily, repeat **every hour**, so new versions arrive within an hour.
4. **Task Settings → User-defined script:**
   ```sh
   curl -fsSL https://raw.githubusercontent.com/dtheofilopoulos/Transmissionic/main/scripts/webui-updater.sh | sh
   ```
5. Select the task and click **Run** once to install now, then open `http://<nas-ip>:9091/transmission/web/` and reload the page.

The script finds the web folder of the Transmission package by itself. To set the folder yourself, put it in front of `sh`. Over SSH, run it as root by adding `sudo` before `WEBUI_DIR=...`:

```sh
curl -fsSL https://raw.githubusercontent.com/dtheofilopoulos/Transmissionic/main/scripts/webui-updater.sh | WEBUI_DIR=/usr/share/transmission/public_html sh
```

For Transmission in Docker, use a folder on a mounted volume and point the container's `TRANSMISSION_WEB_HOME` at it, otherwise the Web UI is lost when the container is recreated.

## Automatic updates

`scripts/webui-updater.sh` checks this repository's latest release and installs it if it's newer. It never asks questions, so it's safe for cron or Synology's Task Scheduler.

* The first time, it keeps a copy of Transmission's own web UI in `<web folder>.original`. Run it with `--restore` to switch back.
* `--check` only reports whether an update is available, `--force` reinstalls.
* A customised `default.json` is kept across updates.
* It writes `updater.json` next to the Web UI. The **About** page uses it to show that automatic updates are on and when they last ran.

The Web UI itself checks GitHub for new releases (at most every 6 hours, can be turned off in Settings) and shows a notification. A web page can't write files on the server, so installing is always done by the script; with an hourly schedule, updates arrive within an hour of a release.

New releases are published automatically by GitHub Actions whenever a push to `main` changes the version in `package.json`.

## Routing torrent traffic through a VPN (e.g. NordVPN)

The Web UI only controls Transmission; the VPN has to be set up on the machine Transmission runs on. On a Synology NAS:

1. In your Nord Account, open **NordVPN → Manual setup → Service credentials** and note the service username and password (they are *not* your Nord login), then download an OpenVPN (UDP) `.ovpn` file for a server.
2. In DSM, open **Control Panel → Network → Network Interface → Create → Create VPN profile → OpenVPN (via importing a .ovpn file)**, enter the service credentials and import the `.ovpn` file.
3. Enable **Use default gateway on remote network** and **Reconnect when the VPN connection is lost**, then **Connect**.

Note that this sends all of the NAS's internet traffic through the VPN, not just Transmission's.

# Configuration

You don't need to specify the server details as they will be automatically detected from the URL of the Web UI.

## Default settings

The settings are stored on the client side, but you can overwrite the default settings by creating a file named `default.json` in the root folder of the Web UI.

The file can contain the following key/value pairs:

| Key                    | Type          | Description                           | Default |
| ---------------------- | ------------- | ------------------------------------- | ------------------------ |
| colorScheme            | `string`      | Possible values: `light` or `dark`    | System default |
| language               | `string`      | An ISO 639-1 language code, example: `en-US` | System default |
| orderBy                | `string`      | Possible values: `name`, `addedDate`, `sizeWhenDone`, `uploadRatio`, `uploadedEver`, `rateUpload`, `activityDate`, `queuePosition`, `percentDone`, `status`, `rateDownload`, `downloadDir` | `addedDate` |
| reverse                | `boolean`     | Reversed ordering                     | `true` |
| useBits                | `boolean`     | Display speed in bit/s                | `true` |
| expandMenu             | `boolean`     | Expand side menu on large screen      | `true` |
| searchByName           | `boolean`     | Search torrents by name               | `true` |
| searchByDirectory      | `boolean`     | Search torrents by download directory | `true` |
| ipFlags                | `boolean`     | Display peer flag                     | `false` |
| openMagnetLinks        | `boolean`     | Open magnet links with Transmissionic | `false` |
| rememberSelectedPreset | `boolean`     | Remember selected preset when adding torrents | `false` |
| compactMode            | `boolean`     | Compact torrent list                  | `false` |
| rememberDownloadDir    | `boolean`     | Remember download directories and pre-fill the last one used | `true` |
| checkForUpdates        | `boolean`     | Check GitHub for new releases         | `true` |
| showTrackerList        | `boolean`     | Always show the list of trackers in the side menu | `false` |
| refreshInterval        | `number`      | Refresh interval in seconds           | `5` |
| timeout                | `number`      | Connection timeout in seconds         | `10` |
| servers                | `array`       | Default servers                       | `[]` |

Server object:

| Key      | Type          | Description                                |
| -------- | ------------- | ------------------------------------------ |
| name     | `string`      | Name to display                            |
| host     | `string`      | Hostname or IP address of Transmission RPC |
| path     | `string`      | Path of Transmission RPC                   |
| port     | `number`      | Port of Transmission RPC                   |
| https    | `boolean`     | Use HTTPS                                  |

Configuration file example:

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

## Magnet protocol

You can handle magnet links directly with the Web UI, but this feature is only available in secure contexts (HTTPS) or from localhost.

To use the Web UI in HTTPS, you must set up a reverse proxy: [[GUIDE] Transmission web in SSL (https) - using nginx as a reverse proxy](https://discourse.osmc.tv/t/guide-transmission-web-in-ssl-https-using-nginx-as-a-reverse-proxy/22549)

List of supported browsers: [Browser compatibility](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/registerProtocolHandler#browser_compatibility)

## Bookmarklet

When using the Web UI, you can import magnet and torrent links using a [bookmarklet](https://en.wikipedia.org/wiki/Bookmarklet). To set up the bookmarklet, open the Web UI settings and simply drag and drop the corresponding button into your bookmarks bar.

You can use the text selection to highlight a magnet link or a hash before cliking on the bookmarklet, otherwise the script will look for a clickable magnet or torrent link in the page.

For mobile users:
1. Long-press the bookmarklet button and select "Copy link address".
2. Add the current page to your favorites and edit the bookmark.
3. Replace the address with the one you previously copied and change the name to "Download with Transmissionic".
4. Go on a torrent page.
5. Tap on the address bar, search for "Download with Transmissionic" and select the bookmark. ([Screenshot](https://i.imgur.com/xcFA4Ez.png))

# Keyboard shortcuts

| Keys                    | Action               |
| ----------------------- | -------------------- |
| `Alt` `T`               | Open torrent         |
| `Alt` `M`               | Open magnet          |
| `Alt` `U`               | Open URL             |
| `Alt` `S`               | Settings             |
| `Alt` `N`               | New server           |
| `Alt` `I`               | Server information   |
| `Alt` `C`               | Server configuration |
| `Alt` `A`               | About                |
| `Alt` `1`-`9`           | Select filter        |
| `Cmd/Ctrl` `Alt` `S`    | Search               |
| `Cmd/Ctrl` `Alt` `T`    | Toggle side menu     |
| `Cmd/Ctrl` `RightArrow` | Next tab             |
| `Cmd/Ctrl` `LeftArrow`  | Previous tab         |
| `Shift` `Click`         | Select torrent       |
| `Ctrl` `A`              | Select all           |
| `Esc`                   | Cancel selection     |

# Translations

Available in Czech, German, Austrian German, Greek, English, Chilean and Costa Rican Spanish, French, Swiss French, Hungarian, Italian, Korean, Dutch, Polish, Portuguese, Brazilian Portuguese, Russian, Slovak, Ukrainian, and simplified and traditional Chinese, thanks to their translators. The translation files are in `public/locales`.

# Build

You need [Node.js](https://nodejs.org/) 22 or later. Install the dependencies and build the Web UI into the `dist` folder:

```
npm install
npm run build:webui
```

To work on it, start a development server with `npm run serve`. Your browser needs same-origin checks disabled to reach Transmission's RPC from another host, for example Chrome started with `--disable-web-security --user-data-dir=~/chromeTemp`.

Releases are published automatically by GitHub Actions whenever a push to `main` changes the version in `package.json`.

Before a release, check the interface against the design system in [DESIGN.md](DESIGN.md):

```
pip install playwright && playwright install chromium
TRANSMISSIONIC_URL=http://<host>:9091/transmission/web/ python3 tools/ui_audit.py
```

# Credits

Based on [Transmissionic](https://github.com/6c65726f79/Transmissionic) by 6c65726f79, released under the MIT License. Country flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT). Font: [Manrope](https://github.com/sharanda/manrope) (SIL Open Font License).
