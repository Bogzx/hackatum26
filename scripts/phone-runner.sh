#!/usr/bin/env bash
# Starts or stops the UiTest runner: the agent loop hosted by the agent's test HAP (`aa test`), for phones where the
# accessibility extension cannot be switched on (the Mate). The agent app is used as usual; its commands reach the
# runner over the in-bundle bus.
#
#   scripts/phone-runner.sh start [--serial HOST:PORT] [--source dump|lookup] [--gateway-port P] [--log FILE]
#   scripts/phone-runner.sh stop  [--serial HOST:PORT] [--gateway-port P]
#
# --source: how the screen is read. `dump` (default) reads a layout dump (the emulator); `lookup` reads per
# component type, for the Mate, where the app cannot read a dump. Serial: --serial, else ONIRO_DEVICE_SERIAL. --gateway-port P forwards the phone's 127.0.0.1:P to this machine's
# port P (`hdc rport`), so the agent app's gateway is http://127.0.0.1:P on the phone. The runner's output (its
# `blindfold-runner:` lines, task_end included) goes to --log (default dist/phone-runner-<serial>.log).
# Needs the agent and its test HAP installed (`oniro-app test` installs both). On an emulator with the extension
# switched on, both would run each task: install the agent without starting the helper.
# `stop` force-stops the agent app (the runner lives in its process).
# Exit codes: 0 done, 2 usage or missing tool, 3 device unreachable, 4 the runner did not report ready.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
AGENT_BUNDLE=org.blindfold.agent
READY_TIMEOUT_S=60
# The runner serves for at most a day per start.
RUN_TIMEOUT_MS=86400000

log() { echo "phone-runner: $*"; }
die() { local code=$1; shift; echo "phone-runner: $*" >&2; exit "$code"; }

ACTION=${1:-}
[ "$ACTION" = start ] || [ "$ACTION" = stop ] || die 2 "usage: $0 start|stop [--serial HOST:PORT] [--source dump|lookup] [--gateway-port P] [--log FILE]"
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

dev() { "$HDC" -t "$SERIAL" shell "$@" 2>&1 | tr -d '\r'; }
[ "$(dev echo ready)" = ready ] || die 3 "device $SERIAL is not reachable"

if [ "$ACTION" = stop ]; then
  dev aa force-stop "$AGENT_BUNDLE" >/dev/null
  if [ -f "$PIDFILE" ]; then
    kill "$(cat "$PIDFILE")" 2>/dev/null || true
    rm -f "$PIDFILE"
  fi
  if [ -n "$PORT" ]; then
    "$HDC" -t "$SERIAL" fport rm "tcp:$PORT" "tcp:$PORT" >/dev/null 2>&1 || true
  fi
  log "stopped"
  exit 0
fi

if [ -n "$PORT" ]; then
  out=$("$HDC" -t "$SERIAL" rport "tcp:$PORT" "tcp:$PORT" 2>&1 | tr -d '\r')
  case "$out" in *OK*|*"already"*) ;; *) die 3 "hdc rport tcp:$PORT failed: $out" ;; esac
  log "phone 127.0.0.1:$PORT -> this machine's port $PORT"
fi

mkdir -p "$(dirname "$LOG")"
: >"$LOG"
nohup "$HDC" -t "$SERIAL" shell aa test -b "$AGENT_BUNDLE" -m entry_test -s unittest OpenHarmonyTestRunner \
  -s class AgentRunner -s agent_runner "$SOURCE" -s timeout "$RUN_TIMEOUT_MS" >>"$LOG" 2>&1 &
echo $! >"$PIDFILE"
deadline=$((SECONDS + READY_TIMEOUT_S))
until grep -q 'blindfold-runner: ready' "$LOG"; do
  if ! kill -0 "$(cat "$PIDFILE")" 2>/dev/null || [ $SECONDS -ge $deadline ]; then
    tail -20 "$LOG" >&2
    die 4 "the runner did not report ready within ${READY_TIMEOUT_S}s (log: $LOG)"
  fi
  sleep 1
done
log "ready on $SERIAL (log: $LOG)"
