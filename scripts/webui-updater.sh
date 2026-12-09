#!/bin/sh
#
# Transmissionic WebUI updater
#
# Installs the latest Transmissionic WebUI release from GitHub into
# Transmission's web folder, and keeps it up to date. Made for running
# unattended (Synology Task Scheduler, cron): it never prompts.
#
# Usage:
#   webui-updater.sh            install or update if a newer release exists
#   webui-updater.sh --force    reinstall the latest release
#   webui-updater.sh --check    only report whether an update is available
#   webui-updater.sh --restore  put back Transmission's original web UI and
#                               keep it (later runs leave it alone until --force)
#
# Settings (environment variables, all optional):
#   WEBUI_DIR   Transmission's web folder. Detected automatically if unset.
#   REPO        GitHub repository (default: dtheofilopoulos/Transmissionic)
#
# Exit codes: 0 ok / up to date, 1 error, 2 (--check only) update available

set -eu

REPO="${REPO:-dtheofilopoulos/Transmissionic}"
# The latest version is read from the redirect of the public "latest release"
# page, which (unlike api.github.com) has no 60-requests-per-hour limit.
LATEST_URL="${LATEST_URL:-https://github.com/${REPO}/releases/latest}"
API="${API:-https://api.github.com/repos/${REPO}/releases/latest}"
DOWNLOAD_BASE="${DOWNLOAD_BASE:-https://github.com/${REPO}/releases/download}"
MODE="${1:-}"

log() { echo "[transmissionic-updater] $*"; }
fail() { log "ERROR: $*"; exit 1; }

# --- Find Transmission's web folder ------------------------------------------
detect_webui_dir() {
    if [ -n "${WEBUI_DIR:-}" ]; then echo "$WEBUI_DIR"; return; fi
    if [ -n "${TRANSMISSION_WEB_HOME:-}" ]; then echo "$TRANSMISSION_WEB_HOME"; return; fi
    for d in \
        /var/packages/transmission/target/share/transmission/public_html \
        /var/packages/transmission/target/share/transmission/web \
        /usr/local/transmission/share/transmission/public_html \
        /usr/local/transmission/share/transmission/web \
        /usr/share/transmission/public_html \
        /usr/share/transmission/web \
        /usr/local/share/transmission/public_html \
        /usr/local/share/transmission/web
    do
        if [ -f "$d/index.html" ]; then echo "$d"; return; fi
    done
}

WEBUI_DIR="$(detect_webui_dir)"
[ -n "$WEBUI_DIR" ] || fail "Transmission's web folder wasn't found. Set WEBUI_DIR to it, e.g. WEBUI_DIR=/var/packages/transmission/target/share/transmission/public_html"
WEBUI_DIR="${WEBUI_DIR%/}"
BACKUP_DIR="${WEBUI_DIR}.original"
PARENT_DIR="$(dirname "$WEBUI_DIR")"

need_write_access() {
    if [ ! -w "$PARENT_DIR" ] || [ ! -w "$WEBUI_DIR" ]; then
        fail "No permission to change $WEBUI_DIR. Run as root: in Synology's Task Scheduler set the user to root, or over SSH put 'sudo' before 'sh' (... | sudo sh). Nothing was changed."
    fi
}

# --- Helpers -------------------------------------------------------------------
fetch() { # fetch URL [OUTFILE]
    if command -v curl >/dev/null 2>&1; then
        if [ -n "${2:-}" ]; then curl -fsSL --retry 3 -o "$2" "$1"; else curl -fsSL --retry 3 "$1"; fi
    elif command -v wget >/dev/null 2>&1; then
        if [ -n "${2:-}" ]; then wget -q -O "$2" "$1"; else wget -q -O - "$1"; fi
    else
        fail "Neither curl nor wget is installed"
    fi
}

json_string() { # json_string KEY  (reads JSON on stdin, prints first value)
    sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -n 1
}

installed_build() {
    if [ -f "$WEBUI_DIR/build.txt" ]; then tr -d ' \r\n' < "$WEBUI_DIR/build.txt"; fi
}

installed_version() {
    if [ -f "$WEBUI_DIR/version.txt" ] && grep -qi transmissionic "$WEBUI_DIR/index.html" 2>/dev/null; then
        tr -d ' \r\n' < "$WEBUI_DIR/version.txt"
    fi
}

write_status() { # write_status VERSION
    cat > "$WEBUI_DIR/updater.json" <<EOF
{"installed":"$1","lastRun":$(date +%s),"repo":"$REPO"}
EOF
    chmod 644 "$WEBUI_DIR/updater.json"
}

# --- NordVPN Transmission (optional) -----------------------------------------
# DSM 7 doesn't let packages run anything as root. This task already runs as
# root, so it keeps the VPN package's helper installed as a boot service.
NORDVPN_PKG=/var/packages/NordVPNTransmission
nordvpn_helper() {
    [ "$(id -u)" = 0 ] || return 0
    if [ -f "$NORDVPN_PKG/target/bin/root-helper.sh" ]; then
        sh "$NORDVPN_PKG/target/bin/root-helper.sh" || log "NordVPN helper setup failed"
    elif [ ! -f "$NORDVPN_PKG/INFO" ] && [ -f /etc/systemd/system/nordvpnd.service ]; then
        # The package was removed (not just being upgraded): remove its boot
        # service too.
        systemctl disable --now nordvpnd >/dev/null 2>&1 || true
        rm -f /etc/systemd/system/nordvpnd.service
        systemctl daemon-reload >/dev/null 2>&1 || true
        log "NordVPN helper removed"
    fi
}

KEEP_ORIGINAL="${WEBUI_DIR}.keep-original"

# --- Restore -----------------------------------------------------------------
if [ "$MODE" = "--restore" ]; then
    need_write_access
    [ -d "$BACKUP_DIR" ] || fail "No backup of the original web UI at $BACKUP_DIR"
    rm -rf "${WEBUI_DIR}.transmissionic"
    mv "$WEBUI_DIR" "${WEBUI_DIR}.transmissionic"
    mv "$BACKUP_DIR" "$WEBUI_DIR"
    : > "$KEEP_ORIGINAL"
    log "Original web UI restored in $WEBUI_DIR (Transmissionic kept in ${WEBUI_DIR}.transmissionic). Scheduled runs leave it alone; run with --force to install Transmissionic again."
    exit 0
fi

if [ "$MODE" != "--check" ]; then
    nordvpn_helper
fi

if [ -f "$KEEP_ORIGINAL" ]; then
    if [ "$MODE" = "--force" ]; then
        rm -f "$KEEP_ORIGINAL"
    else
        log "The original web UI was restored on purpose; nothing to do (run with --force to install Transmissionic)"
        exit 0
    fi
fi

# --- Check GitHub --------------------------------------------------------------
latest_from_redirect() { # prints the tag the "latest release" page redirects to
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL --retry 3 -o /dev/null -w '%{url_effective}' "$LATEST_URL" 2>/dev/null
    elif command -v wget >/dev/null 2>&1; then
        wget -S --spider "$LATEST_URL" 2>&1 | sed -n 's/^ *[Ll]ocation: *\([^ ]*\).*/\1/p' | tr -d '\r' | tail -n 1
    fi | sed -n 's|.*/releases/tag/\([^/?#]*\).*|\1|p'
}

log "Web folder: $WEBUI_DIR"
LATEST="$(latest_from_redirect || true)"
ASSET_URL=""
if [ -n "$LATEST" ]; then
    ASSET_URL="${DOWNLOAD_BASE}/${LATEST}/Transmissionic-webui-${LATEST}.tar.gz"
else
    # Fallback: GitHub API (limited to 60 requests per hour per address)
    RELEASE_JSON="$(fetch "$API")" || fail "Couldn't reach GitHub ($LATEST_URL)"
    LATEST="$(printf '%s' "$RELEASE_JSON" | json_string tag_name)"
    ASSET_URL="$(printf '%s' "$RELEASE_JSON" | tr ',' '\n' | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*webui[^"]*\.tar\.gz\)".*/\1/p' | head -n 1)"
fi
[ -n "$LATEST" ] || fail "Couldn't read the latest release from GitHub"
CURRENT="$(installed_version || true)"
# Build ID of the release (same version can be rebuilt); optional
LATEST_BUILD="$(fetch "${DOWNLOAD_BASE}/${LATEST}/build.txt" 2>/dev/null | tr -d ' \r\n' || true)"
CURRENT_BUILD="$(installed_build || true)"
UP_TO_DATE=0
if [ "$CURRENT" = "$LATEST" ] && { [ -z "$LATEST_BUILD" ] || [ "$LATEST_BUILD" = "$CURRENT_BUILD" ]; }; then UP_TO_DATE=1; fi
log "Installed: ${CURRENT:-none}${CURRENT_BUILD:+ ($CURRENT_BUILD)}, latest: $LATEST${LATEST_BUILD:+ ($LATEST_BUILD)}"

if [ "$MODE" = "--check" ]; then
    if [ "$UP_TO_DATE" = 1 ]; then log "Up to date"; exit 0; fi
    log "Update available"; exit 2
fi

if [ "$UP_TO_DATE" = 1 ] && [ "$MODE" != "--force" ]; then
    write_status "$CURRENT" 2>/dev/null || true
    log "Up to date"
    exit 0
fi

[ -n "$ASSET_URL" ] || fail "Release $LATEST has no webui .tar.gz asset"
need_write_access

# --- Download and install ------------------------------------------------------
# Unpacked next to the web folder, on the same disk, so the swap below is a
# rename that happens at once.
TMP="$(mktemp -d "$PARENT_DIR/.transmissionic.XXXXXX")" || fail "Couldn't create a work folder in $PARENT_DIR"
trap 'rm -rf "$TMP"' EXIT
trap 'exit 1' INT TERM HUP

log "Downloading $ASSET_URL"
fetch "$ASSET_URL" "$TMP/webui.tar.gz" || fail "Download failed"
mkdir "$TMP/new"
tar -xzf "$TMP/webui.tar.gz" -C "$TMP/new" || fail "Couldn't unpack the download"
[ -f "$TMP/new/index.html" ] || fail "The download doesn't contain index.html"

# Keep a copy of Transmission's own web UI the first time
if [ ! -d "$BACKUP_DIR" ] && ! grep -qi transmissionic "$WEBUI_DIR/index.html" 2>/dev/null; then
    cp -a "$WEBUI_DIR" "$BACKUP_DIR"
    log "Original web UI backed up to $BACKUP_DIR"
fi

# Keep a customised default.json (server list / default settings)
if [ -f "$WEBUI_DIR/default.json" ] && [ "$(tr -d ' \r\n' < "$WEBUI_DIR/default.json")" != "{}" ]; then
    cp "$WEBUI_DIR/default.json" "$TMP/new/default.json"
fi

# The VPN package's status file, so the VPN shield shows straight away
if [ -f "$WEBUI_DIR/vpn.json" ]; then cp -p "$WEBUI_DIR/vpn.json" "$TMP/new/vpn.json" 2>/dev/null || true; fi

# Same owner and permissions as the current folder
OWNER="$(stat -c '%u:%g' "$WEBUI_DIR" 2>/dev/null || echo '')"
if [ -n "$OWNER" ]; then chown -R "$OWNER" "$TMP/new" 2>/dev/null || true; fi
find "$TMP/new" -type d -exec chmod 755 {} + 2>/dev/null || true
find "$TMP/new" -type f -exec chmod 644 {} + 2>/dev/null || true

# Swap folders: two renames on the same disk, so the UI is never half-installed
rm -rf "${WEBUI_DIR}.previous"
mv "$WEBUI_DIR" "${WEBUI_DIR}.previous"
if mv "$TMP/new" "$WEBUI_DIR"; then
    rm -rf "${WEBUI_DIR}.previous" "${WEBUI_DIR}.transmissionic"
else
    rm -rf "$WEBUI_DIR"
    mv "${WEBUI_DIR}.previous" "$WEBUI_DIR"
    fail "Couldn't install into $WEBUI_DIR; previous version kept"
fi

write_status "$LATEST"
log "Installed Transmissionic $LATEST. Reload the web page to use it."
