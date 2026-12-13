#!/bin/bash
# Maestro end-to-end flows on an iOS simulator. Run on the Mac from a checkout of this repo:
#   mobile/scripts/e2e-ios.sh [simulator-udid]
# Needs: npm ci done in mobile/, Maestro in ~/.maestro/bin, and a Training Court *dev* build installed
# on the simulator (npx expo run:ios, or simctl install of a Debug TrainingCourt.app).
# Starts its own Metro for this checkout on $TC_E2E_PORT (default 8091) and points the app at it.
# Flows use the in-memory demo data (trainingcourt://?demo=1): no sign-in, no database writes.
set -euo pipefail
MOBILE="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:$PATH"
DEVICE="${1:-${TC_SIM_UDID:-398D6136-7F35-454E-A106-FB8436F4DFBD}}"
PORT="${TC_E2E_PORT:-8091}"
APP=app.trainingcourt.mobile
FIXTURE="$MOBILE/../__tests__/battle-logs/fixtures/dragapult-full.txt"

xcrun simctl listapps "$DEVICE" | grep -q "$APP" || { echo "Install a Training Court dev build on $DEVICE first."; exit 1; }

METRO_PID=""
if ! curl -sf "http://localhost:$PORT/status" | grep -q running; then
  (cd "$MOBILE" && CI=1 npx expo start --port "$PORT" > "${TMPDIR:-/tmp}/tc-e2e-metro.log" 2>&1) &
  METRO_PID=$!
  trap '[ -n "$METRO_PID" ] && pkill -P "$METRO_PID" 2>/dev/null; kill "$METRO_PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 90); do curl -sf "http://localhost:$PORT/status" | grep -q running && break; sleep 1; done
fi
# Point the dev build at this checkout's Metro, and warm the bundle so the first launch is quick.
xcrun simctl spawn "$DEVICE" defaults write "$APP" RCT_jsLocation "localhost:$PORT"
curl -sf "http://localhost:$PORT/node_modules/expo-router/entry.bundle?platform=ios&dev=true" -o /dev/null || true

cd "$MOBILE/maestro"
fail=0
run() { # <clipboard text file or -> <flow>
  if [ "$1" = "-" ]; then printf 'not a battle log' | xcrun simctl pbcopy "$DEVICE"; else xcrun simctl pbcopy "$DEVICE" < "$1"; fi
  maestro --device "$DEVICE" test "$2" || fail=1
}
run - 01-battle-log-review.yaml
run "$FIXTURE" 02-battle-log-quick-import.yaml
run - 03-tournament-rounds.yaml
[ "$fail" = 0 ] && echo "E2E: all flows passed" || { echo "E2E: failures"; exit 1; }
