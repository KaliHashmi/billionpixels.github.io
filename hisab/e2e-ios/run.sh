#!/bin/bash
# Runs the Maestro flows on an iPhone Simulator (GitHub's Macs; see .github/workflows/hisab-ios.yml).
# Usage: run.sh <Hisab.app> <en|ar> <out dir>
# Keeps going after a failed flow, so one run shows as much as possible; ends with an error if any failed.
# Large text comes after the others, so its setting can't affect them; then the company is
# erased and restored from its backup, and last a new company, which erases the demo one.
set -uo pipefail
APP=$1; LANG_CODE=$2; OUT=$3; DEVICE="${DEVICE:-iPhone 17}"
HERE="$(cd "$(dirname "$0")" && pwd)"
# A short run after fixing one step: only.txt holds the languages and the flows to run, such as "en 01 04 08 09" (on one
# line). Delete it for the full test, which every release needs.
ONLY=$(cat "$HERE/only.txt" 2>/dev/null || true)
if [ -n "$ONLY" ]; then
  echo "== SHORT RUN, not the full test: $ONLY"
  [[ " $ONLY " == *" $LANG_CODE "* ]] || exit 0
fi
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DISABLE_UPDATE_CHECK=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true MAESTRO_DRIVER_STARTUP_TIMEOUT=180000

UDID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
print([d['udid'] for r,ds in sorted(json.load(sys.stdin)['devices'].items()) for d in ds if d['name']=='$DEVICE'][-1])")
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"
# A backup saved by the other language's run would make the Files window ask whether to replace it.
find "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" -name "hisab-backup-*" -print -delete 2>/dev/null
BUNDLE=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
# The first opening after installing is slow: do it once before the tests start.
xcrun simctl launch "$UDID" "$BUNDLE"; sleep 25
xcrun simctl io "$UDID" screenshot "$OUT/first-opening.png"
# A freshly started simulator is busy for minutes, and the whole Mac stalls (up to 39 seconds, 29 Dec 2026); a tap
# right after a stall was lost. Wait, 6 minutes at most, until it is calm three times in a row.
CALM=0
for i in $(seq 1 36); do
  T=$SECONDS; xcrun simctl io "$UDID" screenshot "$RUNNER_TEMP/calm.png" >/dev/null 2>&1; T=$((SECONDS - T))
  LOAD=$(sysctl -n vm.loadavg | awk '{print int($2)}')
  if [ "$T" -le 2 ] && [ "$LOAD" -lt $(($(sysctl -n hw.ncpu) * 3)) ]; then CALM=$((CALM + 1)); else CALM=0; fi
  echo "waiting for a calm Mac: picture ${T}s, load $LOAD, calm $CALM/3"
  [ "$CALM" -ge 3 ] && break
  sleep 10
done

xcrun simctl io "$UDID" recordVideo --codec h264 --force "$OUT/video-$LANG_CODE.mp4" & REC=$!
FAILED=0
# maestro writes takeScreenshot images to the current folder.
cd "$OUT" || exit 1
flows() { maestro --device "$UDID" test -e "L=$LANG_CODE" --flatten-debug-output "$@" || FAILED=1; }

if [ -n "$ONLY" ]; then
  for f in "$HERE"/flows/0*.yaml; do
    n=$(basename "$f"); [[ " $ONLY " == *" ${n:0:2} "* ]] && flows --debug-output "$OUT/debug-${n%.yaml}" "$f"
  done
else
flows --debug-output "$OUT/debug" --exclude-tags large,last "$HERE/flows"
find "$OUT" -name "*-tap-ignored.png" | grep -q . && echo "== WARNING: a tap was ignored and repeated; see *-tap-ignored.png"
echo "== On screen at the end:"
maestro --device "$UDID" hierarchy > "$OUT/end.json" 2>/dev/null; python3 "$HERE/screen-text.py" "$OUT/end.json"
xcrun simctl spawn "$UDID" launchctl list | grep -i hisab || echo "== Hisab is NOT running"

xcrun simctl ui "$UDID" content_size accessibility-extra-large
flows --debug-output "$OUT/debug-large" "$HERE/flows/06-large-text.yaml"
xcrun simctl ui "$UDID" content_size large
flows --debug-output "$OUT/debug-restore" "$HERE/flows/09-restore.yaml"
flows --debug-output "$OUT/debug-own" "$HERE/flows/07-own-company.yaml"
fi

for c in "$HOME"/Library/Logs/DiagnosticReports/HisabUAT*; do
  [ -f "$c" ] && { cp "$c" "$OUT/"; echo "== CRASH: $c"; head -c 6000 "$c"; echo; }
done
# The phone's own log is huge (over 100 MB); keep only Hisab's lines.
find "$OUT" -name "device-simulator.log" | while read -r f; do grep -a "HisabUAT\[" "$f" > "$f.hisab" || true; rm "$f"; done
kill -INT $REC; wait $REC
exit $FAILED
