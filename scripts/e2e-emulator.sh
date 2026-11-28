#!/usr/bin/env bash
# Runs the golden paths on an emulator: gateway on a free port, the demo installed and enabled, then
# scripts/e2e/golden.mjs drives each path and checks the bank, the chat and the gateway recordings.
#
#   scripts/e2e-emulator.sh [--serial HOST:PORT] [--live] [--golden 1,2,3] [--dist DIR] [--skip-install]
#                           [--timeout-s N] [--quiet-s N]
#
# Serial: --serial, else ONIRO_DEVICE_SERIAL. HAPs from DIR (default dist/, see scripts/build-haps.sh).
# Planner: PLANNER=fake by default (no key; it answers every step with `fail`, so only the plumbing and the
# privacy checks can pass); --live uses PLANNER=deepseek with the key from ~/Repo/hackatum26/.env, which costs
# money: about 15 model calls per golden path, under the gateway's SPEND_CAP_USD.
# Artifacts (gateway log and data, session copies, screenshots, bank dumps, summary.json) go to
# DIR/e2e/<UTC time>/.
#
# Exit codes: 0 every golden path passed; 1 a golden path failed; 2 usage or missing tool; 3 the gateway did not
#             start; 4 install-demo failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
SERIAL=${ONIRO_DEVICE_SERIAL:-}
DIST="$ROOT/dist"
PLANNER=fake
GOLDEN=1,2,3
SKIP_INSTALL=0
TIMEOUT_S=240
QUIET_S=30
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs HOST:PORT}; shift 2 ;;
    --live) PLANNER=deepseek; shift ;;
    --golden) GOLDEN=${2:?--golden needs a list like 1,3}; shift 2 ;;
    --dist) DIST=${2:?--dist needs a folder}; shift 2 ;;
    --skip-install) SKIP_INSTALL=1; shift ;;
    --timeout-s) TIMEOUT_S=${2:?}; shift 2 ;;
    --quiet-s) QUIET_S=${2:?}; shift 2 ;;
    -h|--help) sed -n '2,18p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "e2e: unknown argument: $1" >&2; exit 2 ;;
  esac
done

die() { local code=$1; shift; echo "e2e: $*" >&2; exit "$code"; }
[ -n "$SERIAL" ] || die 2 "no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL"
for tool in node npm curl oniro-app; do command -v "$tool" >/dev/null || die 2 "$tool is not on PATH"; done
[ -f "$ROOT/gateway/package.json" ] || die 2 "gateway/ is missing"
[ -f "$DIST/chat.hap" ] || die 2 "missing $DIST/chat.hap (run scripts/build-haps.sh)"

OUT="$DIST/e2e/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$OUT"
DATA_DIR="$OUT/gateway-data"

if [ ! -d "$ROOT/gateway/node_modules" ]; then
  echo "e2e: installing gateway dependencies"
  (cd "$ROOT/gateway" && npm ci --no-audit --no-fund >"$OUT/npm-ci.log" 2>&1) || die 3 "npm ci in gateway/ failed (see $OUT/npm-ci.log)"
fi

PORT=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
(cd "$ROOT/gateway" && PLANNER=$PLANNER PORT=$PORT DATA_DIR=$DATA_DIR exec node_modules/.bin/tsx src/main.ts) \
  >"$OUT/gateway.log" 2>&1 &
GATEWAY_PID=$!
trap 'kill "$GATEWAY_PID" 2>/dev/null; wait "$GATEWAY_PID" 2>/dev/null || true' EXIT

deadline=$((SECONDS + 20))
until curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null; do
  kill -0 "$GATEWAY_PID" 2>/dev/null || { tail -5 "$OUT/gateway.log" >&2; die 3 "the gateway exited"; }
  [ $SECONDS -lt $deadline ] || die 3 "the gateway did not answer /api/health on port $PORT within 20s"
  sleep 0.5
done
echo "e2e: gateway on 127.0.0.1:$PORT (planner=$PLANNER, data in $DATA_DIR)"

if [ "$SKIP_INSTALL" = 0 ]; then
  "$ROOT/scripts/install-demo.sh" --serial "$SERIAL" --dist "$DIST" --reset-fixtures || die 4 "install-demo failed"
fi

set +e
node "$ROOT/scripts/e2e/golden.mjs" --serial "$SERIAL" --gateway "http://127.0.0.1:$PORT" \
  --device-gateway "http://10.0.2.2:$PORT" --data-dir "$DATA_DIR" --chat-hap "$DIST/chat.hap" --out "$OUT" \
  --golden "$GOLDEN" --timeout-s "$TIMEOUT_S" --quiet-s "$QUIET_S"
rc=$?
set -e
echo "e2e: artifacts in $OUT"
exit $rc
