#!/usr/bin/env bash
# Runs the golden paths on an emulator: the demo installed and enabled, then for each path a gateway on a free
# port and scripts/e2e/golden.mjs, which drives the path and checks the bank, the shop (path 5), Contacts (path 7), Check-in (path 9), the chat, Settings
# (path 4) and the gateway recordings.
#
#   scripts/e2e-emulator.sh [--serial HOST:PORT] [--live] [--golden 1,2,3,4,5,6,7,9] [--dist DIR] [--data-dir DIR]
#                           [--skip-install] [--timeout-s N] [--quiet-s N] [--answer-from banner|shade]
#
# --answer-from shade: the driver answers House Rules' banner late, from the notification shade (a slow owner).
# Serial: --serial, else ONIRO_DEVICE_SERIAL. HAPs from DIR (default dist/, see scripts/build-haps.sh).
# Planner: by default PLANNER=script with SCRIPT_FILE=gateway/test/e2e/golden-<n>.jsonl, the same plans the
# gateway's host e2e runs (no key, no cost; the gateway restarts per path to load its plan). --live uses
# PLANNER=deepseek with the key from the repo-root .env (gitignored; from a worktree, set ENV_FILE to the main
# clone's .env), which costs money: about 15 model calls per path.
# Gateway data: a fresh folder per run with the script planner; with --live, gateway/data (or --data-dir), so the
# spend ledger and its SPEND_CAP_USD carry over between runs. All paths of one run share it.
# Artifacts (gateway logs and data, session copies, screenshots, bank, shop and Settings dumps, summary.json) go to
# DIST/e2e/<UTC time>/.
#
# Exit codes: 0 every golden path passed; 1 a golden path failed; 2 usage or missing tool; 3 the gateway did not
#             start; 4 install-demo failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
SERIAL=${ONIRO_DEVICE_SERIAL:-}
DIST="$ROOT/dist"
PLANNER=script
DATA_DIR=""
GOLDEN=1,2,3,4,5,6,7,9
SKIP_INSTALL=0
TIMEOUT_S=240
QUIET_S=30
ANSWER_FROM=banner
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs HOST:PORT}; shift 2 ;;
    --live) PLANNER=deepseek; shift ;;
    --golden) GOLDEN=${2:?--golden needs a list like 1,3}; shift 2 ;;
    --dist) DIST=${2:?--dist needs a folder}; shift 2 ;;
    --data-dir) DATA_DIR=${2:?--data-dir needs a folder}; shift 2 ;;
    --skip-install) SKIP_INSTALL=1; shift ;;
    --timeout-s) TIMEOUT_S=${2:?}; shift 2 ;;
    --quiet-s) QUIET_S=${2:?}; shift 2 ;;
    --answer-from) ANSWER_FROM=${2:?--answer-from needs banner or shade}; shift 2 ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "e2e: unknown argument: $1" >&2; exit 2 ;;
  esac
done

die() { local code=$1; shift; echo "e2e: $*" >&2; exit "$code"; }
[ -n "$SERIAL" ] || die 2 "no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL"
for tool in node npm curl oniro-app; do command -v "$tool" >/dev/null || die 2 "$tool is not on PATH"; done
[ -f "$ROOT/gateway/package.json" ] || die 2 "gateway/ is missing"
[ -f "$DIST/chat.hap" ] || die 2 "missing $DIST/chat.hap (run scripts/build-haps.sh)"

GOLDENS=${GOLDEN//,/ }
plan_of() { echo "$ROOT/gateway/test/e2e/golden-$1.jsonl"; }
if [ "$PLANNER" = script ]; then
  for g in $GOLDENS; do [ -f "$(plan_of "$g")" ] || die 2 "no scripted plan for golden path $g: $(plan_of "$g")"; done
fi

OUT="$DIST/e2e/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$OUT"
if [ -z "$DATA_DIR" ]; then
  if [ "$PLANNER" = deepseek ]; then DATA_DIR="$ROOT/gateway/data"; else DATA_DIR="$OUT/gateway-data"; fi
fi

if [ ! -d "$ROOT/gateway/node_modules" ]; then
  echo "e2e: installing gateway dependencies"
  (cd "$ROOT/gateway" && npm ci --no-audit --no-fund >"$OUT/npm-ci.log" 2>&1) || die 3 "npm ci in gateway/ failed (see $OUT/npm-ci.log)"
fi

GATEWAY_PID=""
stop_gateway() {
  [ -n "$GATEWAY_PID" ] || return 0
  kill "$GATEWAY_PID" 2>/dev/null; wait "$GATEWAY_PID" 2>/dev/null || true
  GATEWAY_PID=""
}
trap stop_gateway EXIT

# start_gateway <log file> [script file]; sets PORT and GATEWAY_PID.
start_gateway() {
  PORT=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
  (cd "$ROOT/gateway" && PLANNER=$PLANNER SCRIPT_FILE=${2:-} PORT=$PORT DATA_DIR=$DATA_DIR \
    exec node_modules/.bin/tsx src/main.ts) >"$1" 2>&1 &
  GATEWAY_PID=$!
  local deadline=$((SECONDS + 20))
  until curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null; do
    kill -0 "$GATEWAY_PID" 2>/dev/null || { tail -5 "$1" >&2; die 3 "the gateway exited"; }
    [ $SECONDS -lt $deadline ] || die 3 "the gateway did not answer /api/health on port $PORT within 20s"
    sleep 0.5
  done
}

if [ "$SKIP_INSTALL" = 0 ]; then
  "$ROOT/scripts/install-demo.sh" --serial "$SERIAL" --dist "$DIST" --reset-fixtures || die 4 "install-demo failed"
fi

rc=0
for g in $GOLDENS; do
  dir="$OUT/golden$g"
  mkdir -p "$dir"
  script=""; [ "$PLANNER" = script ] && script=$(plan_of "$g")
  start_gateway "$dir/gateway.log" "$script"
  echo "e2e: golden $g: gateway on 127.0.0.1:$PORT (planner=$PLANNER${script:+, script ${script#"$ROOT"/}})"
  set +e
  node "$ROOT/scripts/e2e/golden.mjs" --serial "$SERIAL" --gateway "http://127.0.0.1:$PORT" \
    --device-gateway "http://10.0.2.2:$PORT" --data-dir "$DATA_DIR" --chat-hap "$DIST/chat.hap" --out "$dir" \
    --golden "$g" --timeout-s "$TIMEOUT_S" --quiet-s "$QUIET_S" --answer-from "$ANSWER_FROM"
  status=$?
  set -e
  stop_gateway
  [ $status -eq 2 ] && die 2 "the driver could not run (see above)"
  [ $status -eq 0 ] || rc=1
done
echo "e2e: artifacts in $OUT"
exit $rc
