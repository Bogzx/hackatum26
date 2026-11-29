#!/usr/bin/env bash
# Brings up the Blindfold demo on this machine: an Oniro emulator instance, the seven apps installed with the
# accessibility extension on, a fresh chat, the gateway with its panel on http://127.0.0.1:8110/, and the agent app
# in front. Needs the toolchain from the README (oniro-app with SDK, command-line tools and emulator; Node 24; JDK 17,
# only to build the HAPs).
#
#   scripts/demo.sh [--instance N] [--memory SIZE] [--build] [--planner deepseek|script] [--seed TEXT]
#                   [--keep-sessions]
#   scripts/demo.sh --reset [--instance N]
#   scripts/demo.sh --stop [--instance N]
#
#   --instance N      emulator pool instance (default 1): hdc 127.0.0.1:55555+N, VNC 127.0.0.1:5900+N; reused if it
#                     is already running
#   --memory SIZE     guest RAM when demo.sh starts the instance (default 2048M)
#   --build           rebuild the HAPs (default: use dist/*.hap if all seven exist, else build them)
#   --planner P       deepseek if the repo-root .env (or ENV_FILE) has DEEPSEEK_API_KEY, else script: the scripted
#                     plan of golden path 1, labelled "Scripted planner, no model", whatever task is typed
#   --seed TEXT       add an incoming Landlord message to the fresh chat (e.g. a made-up invoice or an injection)
#   --keep-sessions   keep the panel's earlier sessions (default: moved to gateway/data/sessions-archive/<time>/,
#                     so a search shows only this demo; the spend ledger in gateway/data is kept either way)
#   --reset           between judge runs: reinstall the apps from dist/ over the running ones, which closes the bank
#                     and the shop (back to their home screens) and ends any running task but keeps the chat's
#                     messages, turn the extension back on and bring the agent app to the front; the gateway and its
#                     sessions stay
#   --stop            stop the gateway demo.sh started, and the emulator instance if demo.sh started it
#
# Exit codes: 0 ready (or stopped); 2 usage or missing tool; 3 emulator; 4 build; 5 install; 6 gateway.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
STATE_DIR="$ROOT/dist/demo"
STATE="$STATE_DIR/state.env"
PORT=8110 # the agent app's default gateway is http://10.0.2.2:8110
DATA_DIR="$ROOT/gateway/data"
TASK="pay the landlord's invoice from the chat"
CHAT=org.blindfold.fixture.chat
AGENT=org.blindfold.agent

INSTANCE=1 MEMORY=2048M BUILD=0 PLANNER="" SEED="" KEEP_SESSIONS=0 STOP=0 RESET=0
while [ $# -gt 0 ]; do
  case "$1" in
    --instance) INSTANCE=${2:?--instance needs a number}; shift 2 ;;
    --memory) MEMORY=${2:?--memory needs a size like 2048M}; shift 2 ;;
    --build) BUILD=1; shift ;;
    --planner) PLANNER=${2:?--planner needs deepseek or script}; shift 2 ;;
    --seed) SEED=${2:?--seed needs a message}; shift 2 ;;
    --keep-sessions) KEEP_SESSIONS=1; shift ;;
    --reset) RESET=1; shift ;;
    --stop) STOP=1; shift ;;
    -h|--help) sed -n '2,25p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "demo: unknown argument: $1" >&2; exit 2 ;;
  esac
done
case "$INSTANCE" in ''|*[!0-9]*) echo "demo: --instance must be 1-99" >&2; exit 2 ;; esac
[ "$INSTANCE" -ge 1 ] && [ "$INSTANCE" -le 99 ] || { echo "demo: --instance must be 1-99" >&2; exit 2; }
case "$PLANNER" in ''|deepseek|script) ;; *) echo "demo: --planner must be deepseek or script" >&2; exit 2 ;; esac

log() { echo "demo: $*"; }
die() { local code=$1; shift; echo "demo: $*" >&2; exit "$code"; }
SERIAL=127.0.0.1:$((55555 + INSTANCE))
export ONIRO_DEVICE_SERIAL=$SERIAL

# A pid is ours only if it is still the gateway we started (pids get reused).
is_our_gateway() { [ -n "${1:-}" ] && ps -o command= -p "$1" 2>/dev/null | grep -q 'src/main.ts'; }

# What the previous run recorded (the state file is read as data, never sourced).
prev() { [ -f "$STATE" ] && sed -n "s/^$1=//p" "$STATE" | head -1 || true; }
PREV_INSTANCE=$(prev STATE_INSTANCE)
PREV_STARTED=$(prev STARTED_EMULATOR)
PREV_PID=$(prev GATEWAY_PID)

instance_state() { oniro-app emulator status 2>/dev/null | awk -v n="$INSTANCE" '$1 == n { print $2 }'; }

if [ "$STOP" = 1 ]; then
  [ -f "$STATE" ] || { log "nothing to stop (no ${STATE#"$ROOT"/})"; exit 0; }
  if is_our_gateway "$PREV_PID"; then
    kill "$PREV_PID"
    while kill -0 "$PREV_PID" 2>/dev/null; do sleep 0.2; done
    log "stopped the gateway (pid $PREV_PID)"
  else
    log "the gateway is not running"
  fi
  if [ "$PREV_STARTED" = 1 ]; then
    oniro-app emulator stop --instance "$PREV_INSTANCE" >/dev/null && log "stopped emulator instance $PREV_INSTANCE"
  else
    log "left emulator instance $PREV_INSTANCE running (it was running before demo.sh)"
  fi
  rm -f "$STATE"
  exit 0
fi

for tool in oniro-app node npm curl; do
  command -v "$tool" >/dev/null || die 2 "$tool is not on PATH (see the README, Toolchain)"
done
HAPS=(agent assistant helper chat bank shop checkin)
missing=0
for h in "${HAPS[@]}"; do [ -f "$ROOT/dist/$h.hap" ] || missing=1; done
# Building and signing run java (oniro-app and hvigor); without it they fail late with "spawn java ENOENT".
if [ "$RESET" = 0 ] && { [ "$BUILD" = 1 ] || [ "$missing" = 1 ]; } && ! command -v java >/dev/null; then
  die 2 "java is not on PATH: building the HAPs needs a JDK 17 (see the README, Toolchain)"
fi

agent_to_front() {
  "$(oniro-app hdc --path)" -t "$SERIAL" shell "aa start -b $AGENT -a EntryAbility" | grep -q 'start ability successfully' ||
    die 5 "the agent app did not start"
}

if [ "$RESET" = 1 ]; then
  [ "$missing" = 0 ] || die 2 "no HAPs in dist/: bring the demo up with scripts/demo.sh first"
  [ "$(instance_state)" = ready ] || die 3 "emulator instance $INSTANCE is not running: start the demo with scripts/demo.sh --instance $INSTANCE"
  "$ROOT/scripts/install-demo.sh" --serial "$SERIAL" || die 5 "install-demo failed"
  agent_to_front
  log "reset: bank and shop closed, any running task ended, chat messages and panel sessions kept, agent app in front"
  exit 0
fi
mkdir -p "$STATE_DIR"

# 1. Emulator: reuse the instance if it runs, else start it.
STARTED_EMULATOR=0
case "$(instance_state)" in
  ready) log "emulator instance $INSTANCE is running ($SERIAL), reusing it" ;;
  booting) oniro-app emulator start --instance "$INSTANCE" --wait-ready 180 >/dev/null || die 3 "instance $INSTANCE did not become ready" ;;
  *)
    log "starting emulator instance $INSTANCE ($MEMORY)"
    oniro-app emulator start --instance "$INSTANCE" --memory "$MEMORY" --wait-ready 180 >/dev/null ||
      die 3 "emulator instance $INSTANCE did not start (oniro-app emulator status; oniro-app doctor)"
    STARTED_EMULATOR=1
    ;;
esac
# An instance an earlier demo.sh run started (and nobody stopped) is still ours to stop.
[ "$PREV_INSTANCE" = "$INSTANCE" ] && [ "$PREV_STARTED" = 1 ] && STARTED_EMULATOR=1
# Keep what --stop needs from here on, also if a later step fails.
GATEWAY_PID=$PREV_PID
write_state() {
  printf 'STATE_INSTANCE=%s\nSTARTED_EMULATOR=%s\nGATEWAY_PID=%s\n' "$INSTANCE" "$STARTED_EMULATOR" "$GATEWAY_PID" >"$STATE"
}
write_state

# The phone keeps its own time zone (Europe/London on a fresh image), so its status bar and the panel next to it
# would show different times. The guest's time service reads persist.time.timezone only at boot: set it to the
# laptop's zone, save it (a persist parameter set right before a restart is otherwise lost), then restart an instance
# demo.sh started. A reused instance shows it after its next restart.
HOST_TZ=$(timedatectl show -p Timezone --value 2>/dev/null || cat /etc/timezone 2>/dev/null || true)
if [[ "$HOST_TZ" =~ ^[A-Za-z0-9_+/-]+$ ]]; then
  HDC=$(oniro-app hdc --path)
  guest_tz=$("$HDC" -t "$SERIAL" shell "param get persist.time.timezone" | tr -d '\r ')
  if [ "$guest_tz" != "$HOST_TZ" ] &&
    "$HDC" -t "$SERIAL" shell "param set persist.time.timezone $HOST_TZ && param save" | grep -q 'Save persist parameters success'; then
    if [ "$STARTED_EMULATOR" = 1 ]; then
      log "set the phone's time zone to $HOST_TZ; restarting instance $INSTANCE once to apply it"
      oniro-app emulator stop --instance "$INSTANCE" >/dev/null
      oniro-app emulator start --instance "$INSTANCE" --memory "$MEMORY" --wait-ready 180 >/dev/null ||
        die 3 "emulator instance $INSTANCE did not come back after setting the time zone"
    else
      log "set the phone's time zone to $HOST_TZ; it shows after the next restart of instance $INSTANCE"
    fi
  fi
fi

# 2. HAPs.
if [ "$BUILD" = 1 ] || [ "$missing" = 1 ]; then
  log "building the HAPs into dist/ (about a minute)"
  cap=()
  if command -v systemd-run >/dev/null && systemd-run --user --scope -q true 2>/dev/null; then
    cap=(systemd-run --user --scope -q -p MemoryMax=8G)
  fi
  ${cap[@]+"${cap[@]}"} nice -n 15 "$ROOT/scripts/build-haps.sh" || die 4 "building the HAPs failed"
else
  log "using the HAPs in dist/ (--build to rebuild)"
fi

# 3. Install, turn the extension on, fresh chat.
"$ROOT/scripts/install-demo.sh" --serial "$SERIAL" --reset-fixtures || die 5 "install-demo failed"
if [ -n "$SEED" ]; then
  HDC=$(oniro-app hdc --path)
  quoted=$(printf "'%s'" "$(printf '%s' "$SEED" | sed "s/'/'\\\\''/g")")
  out=$("$HDC" -t "$SERIAL" shell "aa start -b $CHAT -a EntryAbility --ps seed $quoted" | tr -d '\r')
  case "$out" in *"start ability successfully"*) ;; *) die 5 "seeding the chat failed: $out" ;; esac
  "$HDC" -t "$SERIAL" shell "aa force-stop $CHAT" >/dev/null
  log "added an incoming Landlord message to the chat"
fi

# 4. Gateway on 127.0.0.1:8110.
if is_our_gateway "$GATEWAY_PID"; then
  kill "$GATEWAY_PID"
  while kill -0 "$GATEWAY_PID" 2>/dev/null; do sleep 0.2; done
  log "stopped the previous demo gateway"
fi
GATEWAY_PID=""
write_state
if curl -s -o /dev/null "http://127.0.0.1:$PORT/api/health"; then
  die 6 "port $PORT is in use by another process; stop it (the agent app expects the gateway on $PORT)"
fi
if [ -z "$PLANNER" ]; then
  envfile=${ENV_FILE:-$ROOT/.env}
  if [ -n "${DEEPSEEK_API_KEY:-}" ] ||
    { [ -f "$envfile" ] && grep -Eq '^[[:space:]]*DEEPSEEK_API_KEY[[:space:]]*=[[:space:]]*[^[:space:]]' "$envfile"; }; then
    PLANNER=deepseek
  else
    PLANNER=script
  fi
fi
SCRIPT_FILE=""
[ "$PLANNER" = script ] && SCRIPT_FILE="$ROOT/gateway/test/e2e/golden-1.jsonl"

if [ "$KEEP_SESSIONS" = 0 ] && [ -d "${DATA_DIR:?}/sessions" ]; then
  archive="$DATA_DIR/sessions-archive/$(date -u +%Y%m%dT%H%M%SZ)"
  moved=0
  for f in "$DATA_DIR"/sessions/*.jsonl; do
    [ -f "$f" ] || continue
    mkdir -p "$archive" && mv "$f" "$archive/" && moved=$((moved + 1))
  done
  [ "$moved" = 0 ] || log "moved $moved earlier sessions to ${archive#"$ROOT"/} (the panel starts empty)"
fi

if [ ! -d "$ROOT/gateway/node_modules" ]; then
  log "installing the gateway's dependencies"
  (cd "$ROOT/gateway" && npm ci --no-audit --no-fund >"$STATE_DIR/npm-ci.log" 2>&1) ||
    die 6 "npm ci in gateway/ failed (see $STATE_DIR/npm-ci.log)"
fi
(cd "$ROOT/gateway" && PLANNER=$PLANNER SCRIPT_FILE=$SCRIPT_FILE PORT=$PORT DATA_DIR=$DATA_DIR \
  exec nohup node_modules/.bin/tsx src/main.ts) >>"$STATE_DIR/gateway.log" 2>&1 </dev/null &
GATEWAY_PID=$!
write_state
deadline=$((SECONDS + 20))
until curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null; do
  kill -0 "$GATEWAY_PID" 2>/dev/null || { tail -5 "$STATE_DIR/gateway.log" >&2; die 6 "the gateway exited"; }
  [ $SECONDS -lt $deadline ] || die 6 "the gateway did not answer on port $PORT within 20s"
  sleep 0.5
done

# 5. Agent app in front.
agent_to_front

echo
echo "Blindfold demo is up."
echo "  Panel (what the cloud saw):  http://127.0.0.1:$PORT/"
echo "  Phone screen:                VNC viewer on 127.0.0.1:$((5900 + INSTANCE)) (e.g. remmina vnc://127.0.0.1:$((5900 + INSTANCE)))"
if [ "$PLANNER" = deepseek ]; then
  echo "  Planner:                     DeepSeek (key from ${ENV_FILE:-the repo-root .env}; spend cap SPEND_CAP_USD, default \$2)"
else
  echo "  Planner:                     Scripted planner, no model. No DeepSeek key found, so the gateway replays"
  echo "                               golden path 1 (gateway/test/e2e/golden-1.jsonl) whatever task is typed."
fi
echo "  In the agent app:            type \"$TASK\", keep Blindfold on, tap Start."
echo "                               Then search the panel for DE89 3704 0044 0532 0130 00: no hits."
echo "  Gateway log:                 ${STATE_DIR#"$ROOT"/}/gateway.log"
echo "  Stop:                        scripts/demo.sh --stop"
