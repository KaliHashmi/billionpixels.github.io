#!/bin/bash
# Runs the Maestro flows on an iPhone Simulator (GitHub's Macs; see .github/workflows/hisab-ios.yml).
# Usage: run.sh <Hisab.app> <en|ar> <out dir>
# Keeps going after a failed flow, so one run shows as much as possible; ends with an error if any failed.
set -uo pipefail
APP=$1; LANG_CODE=$2; OUT=$3; DEVICE="${DEVICE:-iPhone 17}"
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DISABLE_UPDATE_CHECK=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true MAESTRO_DRIVER_STARTUP_TIMEOUT=180000

UDID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
print([d['udid'] for r,ds in sorted(json.load(sys.stdin)['devices'].items()) for d in ds if d['name']=='$DEVICE'][-1])")
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"
BUNDLE=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
# The first opening after installing is slow: do it once before the tests start.
xcrun simctl launch "$UDID" "$BUNDLE"; sleep 25
xcrun simctl io "$UDID" screenshot "$OUT/first-opening.png"

xcrun simctl io "$UDID" recordVideo --codec h264 --force "$OUT/video-$LANG_CODE.mp4" & REC=$!
FAILED=0
# The words on the buttons, in the language under test.
WORDS=(-e "L=$LANG_CODE")
while IFS= read -r line; do [ -n "$line" ] && WORDS+=(-e "$line"); done < "$HERE/words.$LANG_CODE.env"
for f in "$HERE"/flows/*.yaml; do
  n=$(basename "$f" .yaml)
  # Maestro writes takeScreenshot images to the current folder.
  mkdir -p "$OUT/$n" && cd "$OUT/$n" || exit 1
  maestro --device "$UDID" test "${WORDS[@]}" \
    --debug-output "$OUT/$n/debug" --flatten-debug-output "$f" || { FAILED=1; echo "FAILED: $n"; }
  xcrun simctl io "$UDID" screenshot "$OUT/$n/zz-end.png"
  maestro --device "$UDID" hierarchy > "$OUT/$n/zz-end.json" 2>/dev/null
  echo "== On screen after $n:"; python3 "$HERE/screen-text.py" "$OUT/$n/zz-end.json"
  xcrun simctl spawn "$UDID" launchctl list | grep -i hisab || echo "== Hisab is NOT running"
done
for c in "$HOME"/Library/Logs/DiagnosticReports/HisabUAT*; do
  [ -f "$c" ] && { cp "$c" "$OUT/"; echo "== CRASH: $c"; head -c 6000 "$c"; echo; }
done
kill -INT $REC; wait $REC
exit $FAILED
