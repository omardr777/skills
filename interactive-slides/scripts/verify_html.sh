#!/usr/bin/env bash
# Verify a generated slides.html by loading it in headless Chrome with ?selftest=1
# The skeleton's selftest walker visits every slide, captures JS errors and
# empty plot containers, then sets <title> to "SELFTEST OK" or "SELFTEST FAIL".
#
# Usage: verify_html.sh path/to/slides.html

set -euo pipefail

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "usage: verify_html.sh path/to/slides.html" >&2
  exit 2
fi

ABS="$(cd "$(dirname "$FILE")" && pwd)/$(basename "$FILE")"

CHROME=""
for c in \
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  "/Applications/Chromium.app/Contents/MacOS/Chromium" \
  "google-chrome" "chromium" "chromium-browser"; do
  if command -v "$c" >/dev/null 2>&1 || [ -x "$c" ]; then
    CHROME="$c"; break
  fi
done
if [ -z "$CHROME" ]; then
  echo "error: Chrome/Chromium not found" >&2
  exit 3
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

"$CHROME" --headless --disable-gpu --no-sandbox \
  --enable-logging=stderr --log-level=0 \
  --virtual-time-budget=20000 \
  --window-size=1400,900 \
  --dump-dom "file://$ABS?selftest=1" \
  > "$TMP/dom.html" 2> "$TMP/log.txt" || true

if ! grep -q 'class="slide[^"]*active' "$TMP/dom.html"; then
  echo "FAIL: no .slide.active rendered — deck did not initialize"
  echo "--- last 30 log lines ---"; tail -30 "$TMP/log.txt"
  exit 1
fi

if grep -q '<title>SELFTEST OK' "$TMP/dom.html"; then
  echo "OK: all slides rendered cleanly"
  awk '/SELFTEST START/,/SELFTEST DONE/' "$TMP/dom.html" \
    | sed -e 's/<[^>]*>//g' | head -40
  exit 0
fi

if grep -q '<title>SELFTEST FAIL' "$TMP/dom.html"; then
  echo "FAIL: selftest reported broken slides"
  awk '/SELFTEST START/,/SELFTEST DONE/' "$TMP/dom.html" \
    | sed -e 's/<[^>]*>//g' | head -80
  exit 1
fi

ERR=$(grep -E "Uncaught|SyntaxError|ReferenceError|TypeError" "$TMP/log.txt" \
  | grep -v "DevTools" || true)
if [ -n "$ERR" ]; then
  echo "FAIL: JS errors detected"
  echo "$ERR"
  exit 1
fi

echo "WARN: selftest did not finish — title=$(grep -o '<title>[^<]*' "$TMP/dom.html" | head -1)"
echo "Inspect $ABS?selftest=1 manually."
exit 1
