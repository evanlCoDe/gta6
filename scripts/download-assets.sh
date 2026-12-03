#!/usr/bin/env bash
# Fetch the source site's media into public/assets.
# Video files are gitignored because the 1920 renditions total ~612 MB.
set -euo pipefail

BASE="https://grandtheftgta.com"
DEST="$(cd "$(dirname "$0")/.." && pwd)/public"

download() {
  local path="$1" out="$2"
  mkdir -p "$(dirname "$DEST/$out")"
  if [ -s "$DEST/$out" ]; then
    echo "skip  $out"
    return
  fi
  echo "fetch $out"
  curl -fsSL --retry 3 --retry-delay 2 "$BASE/$path" -o "$DEST/$out"
}

# 1280 (-720) and 1920 renditions. The player falls back to 1920 when the
# 2560/3840 files are absent.
while IFS='|' read -r path out; do
  download "$path" "$out"
done <<'EOF'
assets/studio-720.mp4|assets/studio-720.mp4
assets/studio.mp4|assets/studio.mp4
assets/downloading-720.mp4|assets/downloading-720.mp4
assets/downloading.mp4|assets/downloading.mp4
assets/opening-720.mp4?cut=37-source|assets/opening-720.mp4
assets/opening.mp4?cut=37-source|assets/opening.mp4
assets/wasted-720.mp4?cut=hold-title|assets/wasted-720.mp4
assets/wasted.mp4?cut=hold-title|assets/wasted.mp4
assets/title-720.mp4|assets/title-720.mp4
assets/title.mp4|assets/title.mp4
assets/cover.webp|assets/cover.webp
assets/cover-2160.webp|assets/cover-2160.webp
assets/download-logo.png|assets/download-logo.png
assets/downloading-still.webp|assets/downloading-still.webp
assets/calibration.svg|assets/calibration.svg
assets/barlow-condensed-500.woff2|assets/barlow-condensed-500.woff2
assets/kumbh-sans.woff2|assets/kumbh-sans.woff2
assets/apple-touch-icon-inset.png|assets/apple-touch-icon-inset.png
assets/app-icon-44.png|assets/app-icon-44.png
assets/app-icon-192.png|assets/app-icon-192.png
assets/app-icon.png|assets/app-icon.png
assets/app-icon-inset-512.png|assets/app-icon-inset-512.png
assets/app-icon-maskable-192.png|assets/app-icon-maskable-192.png
assets/app-icon-maskable-512.png|assets/app-icon-maskable-512.png
assets/GTGTA-graph.png|assets/GTGTA-graph.png
assets/ui/confirm.wav|assets/ui/confirm.wav
assets/ui/up.wav|assets/ui/up.wav
assets/ui/down.wav|assets/ui/down.wav
assets/ui/option.wav|assets/ui/option.wav
assets/ui/adjust.wav|assets/ui/adjust.wav
assets/ui/tab.wav|assets/ui/tab.wav
assets/ui/back.wav|assets/ui/back.wav
EOF

echo "done"
