#!/usr/bin/env bash
# Starts, stops or checks the UiTest runner: the agent loop hosted by the agent's test HAP (`aa test`), for phones
# where the accessibility extension cannot be switched on (the Mate). The agent app is used as usual; its commands
# reach the runner over the in-bundle bus.
#
#   scripts/phone-runner.sh start  --serial S [--source dump|lookup] [--gateway-port P] [--log FILE]
#   scripts/phone-runner.sh stop   --serial S [--log FILE]
#   scripts/phone-runner.sh status --serial S [--log FILE]
#
# Serial: --serial, else ONIRO_DEVICE_SERIAL. --source: how the screen is read: `dump` (default) reads a layout dump
# (the emulator); `lookup` reads per component type, for the Mate, where the app cannot read a dump.
# --gateway-port P forwards the phone's 127.0.0.1:P to this machine's port P (`hdc rport`), and the runner runs every
# task against http://127.0.0.1:P, also tasks typed in the app (whose default is the emulator's 10.0.2.2:8110). A
# runner started without --gateway-port uses the gateway each task names (`aa start --ps gateway`). The runner's
# output (its `blindfold-runner:` lines, task_end included) goes to --log (default dist/phone-runner-<serial>.log); start keeps its source and port next to it, so stop
# removes the forward and status reports them.
# Needs the agent and its test HAP installed (`oniro-app test` installs both). On an emulator with the extension
# switched on, both would run each task: install the agent without starting the helper.
# `stop` force-stops the agent app (the runner lives in its process).
# Exit codes: 0 done (status: running), 1 status: not running, 2 usage or missing tool, 3 device unreachable, a
# runner already running (start) or still running after stop, 4 the runner did not report ready, 5 UiTest's last connection did not close, 6 listing
# the phone's apps failed.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
AGENT_BUNDLE=org.blindfold.agent
READY_TIMEOUT_S=60
AAMS_POLLS=30 # one a second
STOP_POLLS=30 # one a second: the runner's `aa test` outlives the app's force-stop for a few seconds
# The runner serves for at most a day per start.
RUN_TIMEOUT_MS=86400000

log() { echo "phone-runner: $*"; }
die() { local code=$1; shift; echo "phone-runner: $*" >&2; exit "$code"; }

ACTION=${1:-}
case "$ACTION" in start|stop|status) ;; *) die 2 "usage: $0 start|stop|status --serial S [--source dump|lookup] [--gateway-port P] [--log FILE]" ;; esac
shift
SERIAL=${ONIRO_DEVICE_SERIAL:-}
PORT=""
LOG=""
SOURCE=dump
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs HOST:PORT}; shift 2 ;;
    --gateway-port) PORT=${2:?--gateway-port needs a port}; shift 2 ;;
    --source) SOURCE=${2:?--source needs dump or lookup}; shift 2 ;;
    --log) LOG=${2:?--log needs a file}; shift 2 ;;
    *) die 2 "unknown argument: $1" ;;
  esac
done
[ "$SOURCE" = dump ] || [ "$SOURCE" = lookup ] || die 2 "--source is dump or lookup, not $SOURCE"
[ -n "$SERIAL" ] || die 2 "no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL"
HDC=${HDC:-$(command -v hdc || oniro-app hdc --path 2>/dev/null || true)}
[ -n "$HDC" ] && [ -x "$HDC" ] || die 2 "hdc not found (set HDC, or put oniro-app on PATH)"
LOG=${LOG:-$ROOT/dist/phone-runner-${SERIAL//[:\/]/_}.log}
PIDFILE=$LOG.pid
STATE=$LOG.state

dev() { "$HDC" -t "$SERIAL" shell "$@" 2>&1 | tr -d '\r'; }
[ "$(dev echo ready)" = ready ] || die 3 "device $SERIAL is not reachable"

# Whether the runner's `aa test` is alive on the phone.
running() { [ "$(dev ps -ef | grep -v grep | grep -c 'agent_runner' || true)" -gt 0 ]; }
# The source and port the last start used ('' when unknown).
saved() { [ -f "$STATE" ] && sed -n "s/^$1=//p" "$STATE" || true; }

if [ "$ACTION" = status ]; then
  port=$(saved port)
  source_kind=$(saved source)
  if running; then state=running; else state="not running"; fi
  log "$state on $SERIAL (source ${source_kind:-unknown}, gateway port ${port:-none})"
  if [ -n "$port" ]; then
    "$HDC" -t "$SERIAL" fport ls 2>&1 | tr -d '\r' | grep "tcp:$port" | sed 's/^/phone-runner: forward /' || \
      log "forward tcp:$port is gone"
  fi
  if [ -f "$LOG" ]; then
    { grep 'blindfold-runner:' "$LOG" || true; } | tail -5 | sed 's/^/phone-runner: last: /'
  fi
  [ "$state" = running ]
  exit $?
fi

if [ "$ACTION" = stop ]; then
  dev aa force-stop "$AGENT_BUNDLE" >/dev/null
  if [ -f "$PIDFILE" ]; then
    kill "$(cat "$PIDFILE")" 2>/dev/null || true
    rm -f "$PIDFILE"
  fi
  for _ in $(seq 1 "$STOP_POLLS"); do running || break; sleep 1; done
  # The saved source and port stay, so a later stop or restart still has them.
  ! running || die 3 "the runner on $SERIAL is still running ${STOP_POLLS} s after the agent was stopped"
  port=${PORT:-$(saved port)}
  if [ -n "$port" ]; then
    "$HDC" -t "$SERIAL" fport rm "tcp:$port" "tcp:$port" >/dev/null 2>&1 || true
  fi
  rm -f "$STATE"
  log "stopped"
  exit 0
fi

running && die 3 "a runner is already running on $SERIAL (stop it first: $0 stop --serial $SERIAL)"

# Right after an install or a test run, the last UiTest connection to the accessibility service (client hdcd) can
# still be there, and a runner started then fails with RET_ERR_CONNECTION_EXIST. Other apps' accessibility services
# (the Mate has one) stay connected, so only hdcd is waited for. Under pipefail, greps at the end of a pipe read
# all their input (no -q): one that stops at the first match can kill the writer and turn a match into a failure.
for i in $(seq 1 "$AAMS_POLLS"); do
  dev hidumper -s AccessibilityManagerService -a -c | grep 'bundleName: hdcd' >/dev/null || break
  [ "$i" -lt "$AAMS_POLLS" ] || die 5 "UiTest's last connection (hdcd) is still open after ${AAMS_POLLS}s; try again"
  sleep 1
done

# The apps the runner may list and open, found here with `hdc shell` (bm inside the runner sees no user apps on the
# Mate). Node runs scripts/runner-apps.mjs. It runs before the forward, so a failed listing leaves nothing behind.
command -v node >/dev/null || die 2 "node is not on PATH (it lists the phone's apps for the runner)"
APPS=$(node "$ROOT/scripts/runner-apps.mjs" --hdc "$HDC" --serial "$SERIAL") || die 6 "listing the phone's apps failed"

if [ -n "$PORT" ]; then
  # A runner started with another --log leaves its forward; a second rport of the same port fails, so reuse it.
  if "$HDC" -t "$SERIAL" fport ls 2>&1 | tr -d '\r' | grep -F "$SERIAL" | grep -F "tcp:$PORT tcp:$PORT" | grep Reverse >/dev/null; then
    log "phone 127.0.0.1:$PORT -> this machine's port $PORT (forward already there)"
  else
    out=$("$HDC" -t "$SERIAL" rport "tcp:$PORT" "tcp:$PORT" 2>&1 | tr -d '\r')
    case "$out" in *OK*|*"already"*) ;; *) die 3 "hdc rport tcp:$PORT failed: $out" ;; esac
    log "phone 127.0.0.1:$PORT -> this machine's port $PORT"
  fi
fi

mkdir -p "$(dirname "$LOG")"
: >"$LOG"
printf 'source=%s\nport=%s\n' "$SOURCE" "$PORT" >"$STATE"
# The runner runs every task against this gateway, whatever the app asks for; without one, the task's own.
GATEWAY_ARGS=()
[ -z "$PORT" ] || GATEWAY_ARGS=(-s runner_gateway "http://127.0.0.1:$PORT")
nohup "$HDC" -t "$SERIAL" shell aa test -b "$AGENT_BUNDLE" -m entry_test -s unittest OpenHarmonyTestRunner \
  -s class AgentRunner -s agent_runner "$SOURCE" "${GATEWAY_ARGS[@]}" -s runner_apps "$APPS" -s timeout "$RUN_TIMEOUT_MS" \
  >>"$LOG" 2>&1 &
echo $! >"$PIDFILE"
deadline=$((SECONDS + READY_TIMEOUT_S))
until grep -q 'blindfold-runner: ready' "$LOG"; do
  # An `aa test` that has exited has written all it will; read the log once more before giving up.
  if { ! kill -0 "$(cat "$PIDFILE")" 2>/dev/null && ! grep -q 'blindfold-runner: ready' "$LOG"; } ||
    [ $SECONDS -ge $deadline ]; then
    tail -20 "$LOG" >&2
    die 4 "the runner did not report ready within ${READY_TIMEOUT_S}s (log: $LOG)"
  fi
  sleep 1
done
log "ready on $SERIAL (log: $LOG)"
