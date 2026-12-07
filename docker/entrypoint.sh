#!/bin/sh
# Copies the Transmissionic web UI into /out (or the folder given as the
# first argument), keeping a customised default.json.
set -e
OUT="${1:-/out}"
if [ ! -d "$OUT" ]; then
    echo "Mount the folder Transmission serves its web interface from at $OUT," >&2
    echo "for example: docker run --rm -v /volume1/docker/transmission/webui:/out ghcr.io/dtheofilopoulos/transmissionic" >&2
    exit 1
fi
KEEP=""
if [ -f "$OUT/default.json" ] && [ "$(tr -d ' \r\n' < "$OUT/default.json")" != "{}" ]; then
    KEEP="$(mktemp)"; cp "$OUT/default.json" "$KEEP"
fi
# Replace the previous web UI, leaving anything else in the folder alone
for f in /webui/* /webui/.[!.]*; do
    [ -e "$f" ] || continue
    rm -rf "$OUT/$(basename "$f")"
done
cp -a /webui/. "$OUT"/
[ -n "$KEEP" ] && cp "$KEEP" "$OUT/default.json" && rm -f "$KEEP"
echo "Transmissionic ${TRANSMISSIONIC_VERSION} installed into $OUT. Reload the web page to use it."
