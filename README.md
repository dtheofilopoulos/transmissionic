<p align="center">
  <img src="public/assets/icon/favicon.png" width="96">
</p>
<h3 align="center">Transmissionic</h3>

<p align="center">
  Transmissionic is a free multi-platform remote for Transmission Daemon built with <a href="https://ionicframework.com/">Ionic</a> and <a href="https://vuejs.org/">Vue.js</a>.<br>
  It can be used as <a href="https://github.com/transmission/transmission/wiki/Web-Interface">Web Interface</a>, Android/iOS app and Windows/Linux/macOS program.
</p>
<p align="center">
  
</p>

----

> **This is a maintained fork** of [6c65726f79/Transmissionic](https://github.com/6c65726f79/Transmissionic), which has had no release since March 2023. It focuses on the **Web UI** and is tested with Transmission 4.0 and 4.1. See [What's new in this fork](#whats-new-in-this-fork).

![Version](https://img.shields.io/github/v/release/dtheofilopoulos/Transmissionic?label=Release)
![GitHub all releases](https://img.shields.io/github/downloads/dtheofilopoulos/Transmissionic/total?label=Downloads)

# What's new in this fork

**1.13.1**

* Alignment fixes throughout the interface

**1.13.0**

* Redesigned interface: modern sidebar with server status, page title with inline search and an Add menu, helpful empty screens, cleaner status bar and dialogs, refreshed light theme

**1.12.0**

* Midnight dark theme and a refreshed look: SVG icons and flags, state-coloured play/pause buttons and progress bars, rounded dialogs, pill counters

**1.11.0**

* Dark mode in shades of dark blue instead of black and grey (refined in 1.12.0)

**1.10.1**

* Updater works on VPNs and shared connections (no longer uses GitHub's rate-limited API)

**1.10.0**

* More server settings: seeding queue, default trackers, login protection
* Sort by progress, status, download speed and download directory
* Updated Greek translation

**1.9.0**

* **Download directories are remembered** per server (most recent first) and the last one used is pre-filled when adding a torrent. Old ones can be removed from the list with ×. Can be turned off in Settings.
* **Update notifications** in the Web UI, plus an [updater script](#automatic-updates) that installs new releases on the server (e.g. a Synology NAS) automatically.
* Fixed adding `.torrent` files when the Web UI is opened over plain HTTP on a LAN address ("no web crypto support") — [#1340](https://github.com/6c65726f79/Transmissionic/issues/1340)
* Fixed magnet links with a 32-character (base32) hash ("t.charCodeAt is not a function") — [#1384](https://github.com/6c65726f79/Transmissionic/issues/1384)
* Fixed the blank torrent details page in Firefox after adding a torrent — [#1404](https://github.com/6c65726f79/Transmissionic/issues/1404)
* Fixed picking a suggested directory with the keyboard (it was shown but not used)
* Sizes now use the same units as Transmission (1 GB = 1000 MB); they were divided by 1024 but labelled GB — [#1376](https://github.com/6c65726f79/Transmissionic/issues/1376), [#1329](https://github.com/6c65726f79/Transmissionic/issues/1329)
* No more "Couldn't read default.json" errors in Transmission's log — [#1369](https://github.com/6c65726f79/Transmissionic/issues/1369), [#1352](https://github.com/6c65726f79/Transmissionic/issues/1352)
* Updated dependencies (Vue 3.5, Ionic 6.7, Swiper 14, parse-torrent 11.0.24) and removed known-vulnerable packages from the Web UI bundle
* General bug fixes

# About

## Main features

* Manage multiple servers
* Add torrent from local file or magnet link
* Drag & drop torrent file
* Magnet protocol support
* Start/stop/reannounce/verify/delete one or more torrents
* Modify torrent's options
* Set the location of a torrent
* Select and rename torrent's files
* Edit tracker list
* View the list of peers with country flags
* Sort torrents by trackers
* Open files in explorer
* Use presets when adding torrents

## Screenshots

<img src="https://i.imgur.com/STtzxrY.png" width="300"> <img src="https://i.imgur.com/5Y9ML4s.png" width="300">

## Translation

Available languages:
- **Czech** (Cyril Veverka, Ti)
- **German** (Alain Nussbaumer)
- **Austrian German** (Alain Nussbaumer, Tobias W)
- **Greek** (Dtheofilopoulos)
- **English**
- **Chilean Spanish** (Sebastian)
- **Costa Rican Spanish** (Zenón Monge)
- **French**
- **Swiss French** (Alain Nussbaumer, ZertyCraft)
- **Hungarian** (Daniel)
- **Italian** (Emanuele Ruzza)
- **Korean** (Mild_Coffee)
- **Dutch** (John)
- **Polish** (Matthew)
- **Portuguese** (Humberto Faria)
- **Brazilian Portuguese** (JFSilvaBr)
- **Russian** (Alek Depler)
- **Slovak** (Tomas)
- **Ukrainian** (Oleksandr Popov, stanol)
- **Chinese (simplified)** (Cuiweiqiang dlnu, xiatian)
- **Chinese (traditional)** (Steven F)

You can help with the translation by joining the project on [POEditor](https://poeditor.com/join/project?hash=sbVnI9eo3d). If your language is not availaible, feel free to add it.

Thanks to all contributors.

## Compatibility

### Web UI

| Browser         | Chrome    | Firefox   | Safari    | Edge      | IE        | Chrome for Android | Safari on iOS  |
| --------------- | --------- | --------- | --------- | --------- | --------- | ------------------ | -------------- |
| Version         | ≥23 ✔     | ≥21 ✔     | ≥6 ✔      | ≥79 ✔     | ❌         | ≥90 ✔              | ≥6 ✔           |

### Application

| OS              | Windows   | Linux     | macOS     | Android   | iOS       |
| --------------- | --------- | --------- | --------- | --------- | --------- |
| Version         | ≥10 ✔     | ✔        | ≥10.11 ✔  | ≥5.0 ✔    | ≥12 ✔     |

## Motivations

* Provide a unified interface for all platforms
* Improve myself on Vue.js and Ionic
* Get familiar with GitHub

## Inspirations

Interface and features inspired by [Transmission Remote](https://github.com/y-polek/TransmissionRemote) and [Transmission Remote GUI](https://github.com/transmission-remote-gui/transgui).

# Installation

You must first [enable remote access](https://github.com/transmission/transmission/blob/main/docs/Web-Interface.md#enabling-the-web-interface) in Transmission settings.

## Web UI

Download `Transmissionic-webui-[version].zip` from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page and unzip it.

### Method 1

Set an [environment variable](https://github.com/transmission/transmission/blob/main/docs/Environment-Variables.md) named `TRANSMISSION_WEB_HOME` with the path of the extracted folder as value.

Example:
```bash
export TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
```

### Method 2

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

> **Debian / systemd:** setting `TRANSMISSION_WEB_HOME` in `/etc/profile` has no effect on the `transmission-daemon` service ([#1375](https://github.com/6c65726f79/Transmissionic/issues/1375)). Add it to the service instead with `sudo systemctl edit transmission-daemon`:
> ```ini
> [Service]
> Environment=TRANSMISSION_WEB_HOME=/path/to/transmissionic/folder
> ```
> then `sudo systemctl restart transmission-daemon`.

### Synology NAS

The updater script below installs the Web UI into the Transmission package's web folder and keeps it up to date, so you don't need to copy files by hand.

1. In DSM, open **Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script**.
2. **General:** name it `Transmissionic updater`, user **root**.
3. **Schedule:** run daily (or every hour).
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

### Automatic updates

`scripts/webui-updater.sh` checks this repository's latest release and installs it if it's newer. It never asks questions, so it's safe for cron or Synology's Task Scheduler.

* The first time, it keeps a copy of Transmission's own web UI in `<web folder>.original`. Run it with `--restore` to switch back.
* `--check` only reports whether an update is available, `--force` reinstalls.
* A customised `default.json` is kept across updates.
* It writes `updater.json` next to the Web UI. The **About** page uses it to show that automatic updates are on and when they last ran.

The Web UI itself checks GitHub for new releases (at most every 6 hours, can be turned off in Settings) and shows a notification. A web page can't write files on the server, so installing is always done by the script.

New releases are published automatically by GitHub Actions whenever a push to `main` changes the version in `package.json`.

### Routing torrent traffic through a VPN (e.g. NordVPN)

The Web UI only controls Transmission; the VPN has to be set up on the machine Transmission runs on. On a Synology NAS:

1. In your Nord Account, open **NordVPN → Manual setup → Service credentials** and note the service username and password (they are *not* your Nord login), then download an OpenVPN (UDP) `.ovpn` file for a server.
2. In DSM, open **Control Panel → Network → Network Interface → Create → Create VPN profile → OpenVPN (via importing a .ovpn file)**, enter the service credentials and import the `.ovpn` file.
3. Enable **Use default gateway on remote network** and **Reconnect when the VPN connection is lost**, then **Connect**.

Note that this sends all of the NAS's internet traffic through the VPN, not just Transmission's.

## Linux

Download the [AppImage](https://appimage.org/) from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page.

It's recommended to use [AppImageLauncher](https://github.com/TheAssassin/AppImageLauncher) to take advantage of the torrent file assosiation and magnet link handling.

## macOS

Download the DMG from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page.

When you try to install it, you will get an error. After getting the error, go to `System Preferences > Security & Privacy` and click on `Open Anyway`.

## iOS

Download the IPA from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page.

Use a tool like [AltStore](https://altstore.io/) to sideload the app on your device.

## Other

Simply download the installer for the desired platform from the [latest release](https://github.com/dtheofilopoulos/Transmissionic/releases/latest) page and install it.

# Configuration

## Web UI

You don't need to specify the server details as they will be automatically detected from the URL of the Web UI.

### Default settings

The settings are stored on the client side, but you can overwrite the default settings by creating a file named `default.json` in the root folder of the Web UI.

The file can contain the following key/value pairs:

| Key                    | Type          | Description                           | Default |
| ---------------------- | ------------- | ------------------------------------- | ------------------------ |
| colorScheme            | `string`      | Possible values: `light` or `dark`    | System default |
| language               | `string`      | An ISO 639-1 language code, example: `en-US` | System default |
| orderBy                | `string`      | Possible values: `name`, `addedDate`, `sizeWhenDone`, `uploadRatio`, `uploadedEver`, `rateUpload`, `activityDate`, `queuePosition` | `addedDate` |
| reverse                | `boolean`     | Reversed ordering                     | `true` |
| useBits                | `boolean`     | Display speed in bit/s                | `true` |
| expandMenu             | `boolean`     | Expand side menu on large screen      | `true` |
| searchByName           | `boolean`     | Search torrents by name               | `true` |
| searchByDirectory      | `boolean`     | Search torrents by download directory | `true` |
| ipFlags                | `boolean`     | Display peer flag                     | `false` |
| openMagnetLinks        | `boolean`     | Open magnet links with Transmissionic | `false` |
| rememberSelectedPreset | `boolean`     | Remember selected preset when adding torrents | `false` |
| compactMode            | `boolean`     | Compact torrent list                  | `false` |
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

### Magnet protocol

You can handle magnet links directly with the Web UI, but this feature is only available in secure contexts (HTTPS) or from localhost.

To use the Web UI in HTTPS, you must set up a reverse proxy: [[GUIDE] Transmission web in SSL (https) - using nginx as a reverse proxy](https://discourse.osmc.tv/t/guide-transmission-web-in-ssl-https-using-nginx-as-a-reverse-proxy/22549)

List of supported browsers: [Browser compatibility](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/registerProtocolHandler#browser_compatibility)

### Bookmarklet

When using the Web UI, you can import magnet and torrent links using a [bookmarklet](https://en.wikipedia.org/wiki/Bookmarklet). To set up the bookmarklet, open the Web UI settings and simply drag and drop the corresponding button into your bookmarks bar.

You can use the text selection to highlight a magnet link or a hash before cliking on the bookmarklet, otherwise the script will look for a clickable magnet or torrent link in the page.

For mobile users:
1. Long-press the bookmarklet button and select "Copy link address".
2. Add the current page to your favorites and edit the bookmark.
3. Replace the address with the one you previously copied and change the name to "Download with Transmissionic".
4. Go on a torrent page.
5. Tap on the address bar, search for "Download with Transmissionic" and select the bookmark. ([Screenshot](https://i.imgur.com/xcFA4Ez.png))

## Electron

### Magnet protocol

To handle magnet links in Windows, you need to set Transmissionic as the default program.

To do so, go to "Choose default apps by protocol" in the Windows settings, scroll down to "MAGNET" then select Transmissionic.

### Path mapping

You can configure path mapping on computer, this allow you to match remote paths with local paths to open the file explorer. This parameter works exactly the same way as [Transmission Remote GUI](https://github.com/transmission-remote-gui/transgui).

Example:
```
/mnt/ssd = \\192.168.1.1\ssd
```
`/mnt/ssd` = Remote path on the server where Transmission daemon is running.

`\\192.168.1.1\ssd` = Local path to access the shared folder.

In this case, the remote server IP is `192.168.1.1`, and the folder `/mnt/ssd` must be shared on the network as `ssd`.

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

# Build

## Requirements

You must have [Node.js](https://nodejs.org/) installed, then you can clone this repo and install dependencies by running this in the root folder of the project:

```
npm install
```

If you want to build the APK, you must install [Android Studio](https://developer.android.com/studio) or [JDK](https://www.oracle.com/java/technologies/javase/javase-jdk8-downloads.html).

If you want to build the IPA, you must install [Xcode](https://apps.apple.com/app/xcode/id497799835).

## Web UI

Simply run the following command:

```
npm run build:webui
```

This will build the Web UI inside the `dist` folder.

## Electron

First, synchronize Electron content by running this in the root folder of the project:

```
npm run sync:electron
```

Then place your terminal in the `electron` folder and run this:

```
npm install
```

### Windows

```
npm run electron:build-windows
```

### Linux

```
npm run electron:build-linux
```

### macOS

```
npm run electron:build-mac
```

The installer will be located in the `electron/dist` folder.

## Android

Start by running this in the root folder of the project:

```
npm run sync:android
```

### With Android Studio

Open Android Studio by running:

```
npx cap open android
```

Once Android Studio has loaded the project, build the app from `Build > Make Project`

### Without Android Studio

Place your terminal in the `android` folder and run this:

```
./gradlew build
```

The APK will be located in the `android/app/build/outputs/apk` folder.

## iOS

Start by running this in the root folder of the project:

```
npm run sync:ios
```

Then open Xcode by running:

```
npx cap open ios
```

# Development

You can start a local dev server using Ionic, but you need to disable same origin policy in your browser to connect to Transmission RPC from a different host. For example, run a new instance of chrome with these flags : `--disable-web-security --disable-gpu --user-data-dir=~/chromeTemp`

Then start the dev server by running this in the root folder of the project: 

```
npm run serve
```

If you want to contribute and pull your changes to this project, please work on the `dev` branch as it contains all the latest changes.

# TODO

- [x] Add iOS/macOS support
- [x] Add server configurations modal
- [x] Add magnet url handling on Windows
- [ ] ~~Use ion-virtual-scroll when availaible for Vue.js~~
