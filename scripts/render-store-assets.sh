#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

CHROME_BIN="${CHROME_PATH:-}"
if [ -z "$CHROME_BIN" ]; then
  for candidate in google-chrome-stable google-chrome chromium-browser chromium \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
    if command -v "$candidate" >/dev/null 2>&1; then
      CHROME_BIN="$candidate"
      break
    elif [ -x "$candidate" ]; then
      CHROME_BIN="$candidate"
      break
    fi
  done
fi

if [ -z "$CHROME_BIN" ]; then
  echo "Could not find a Chrome/Chromium binary. Set CHROME_PATH to its location." >&2
  exit 1
fi

echo "Using Chrome binary: $CHROME_BIN"

for n in 1 2; do
  "$CHROME_BIN" --headless=new --disable-gpu --no-sandbox \
    --screenshot="store-assets/screenshot${n}.png" \
    --window-size=1280,800 --force-device-scale-factor=1 \
    "file://$(pwd)/store-assets/screenshot${n}.html"
done

VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
ZIP_NAME="store-assets/pocketsmith-budget-v${VERSION}.zip"

rm -f store-assets/pocketsmith-budget-v*.zip
zip -r "$ZIP_NAME" manifest.json popup.html popup.css popup.js options.html options.css options.js icons -x ".*"

echo "Built $ZIP_NAME"
