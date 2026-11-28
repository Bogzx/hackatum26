#!/usr/bin/env bash
# One step from this checkout to a running demo on a real phone (the Mate) or an emulator: build the HAPs here,
# sign and install them on the machine the phone is plugged into, start a gateway and the UiTest runner there, and
# check the lot.
#
#   scripts/phone-demo.sh deploy --env-file F [--host H] [--serial S] [--port P] [--emulator] [--no-build]
#   scripts/phone-demo.sh deploy --planner script [--host H] [--serial S] [--port P] [--emulator] [--no-build]
#   scripts/phone-demo.sh check  [--host H] [--serial S] [--port P]
#   scripts/phone-demo.sh task   [--host H] [--serial S] [--port P] [--blindfold off] "<task>"
#   scripts/phone-demo.sh stop   [--host H] [--serial S] [--port P]
#
# deploy: builds agent, assistant, the agent's test HAP (the runner), chat, bank, shop and checkin here (one heavy build), stages them in
#   dist/phone-demo/ with a manifest (git commit, bundle, versionCode, sha256). For a phone the staged copies say
#   compileSdkType HarmonyOS, which `oniro-app sign --harmonyos` requires; the HAP is otherwise unchanged. With
#   --host, copies the staged HAPs, this script, phone-runner.sh, runner-apps.mjs, gateway/ and core/src to
#   H:~/blindfold-phone-demo and runs the rest there over ssh (no build on H). There: signs each HAP with `oniro-app sign --harmonyos` (needs
#   that machine's `oniro-app auth` session; --emulator: the HAPs keep their emulator signature), installs them,
#   records each install time, starts a gateway on 127.0.0.1:P (P default 8115), starts the runner (phone-runner.sh
#   --source lookup --gateway-port P), then runs check. The gateway's planner is DeepSeek, so a judge's own task works:
#   the key comes from --env-file F (DEEPSEEK_API_KEY, on the phone's machine with --host; never printed), and so do
#   the spend cap (SPEND_CAP_USD, else the gateway's default) and its ledger in that machine's
#   dist/phone-demo-state/gateway-data. `--planner script` replays golden path 1 with no model and no key instead.
# check: changes nothing. One line per check, then the exit code of the first failed one:
#   10 phone not reachable, 11 a HAP is missing or not the deployed build, 12 runner not running or not ready,
#   13 the phone's port P is not forwarded, 14 gateway not healthy on P, 15 screen locked, 16 no DEEPSEEK key for the
#   deepseek planner, 17 no spend left. Run from the build checkout, it also fails 11 when the deployed build is not
#   this checkout's commit.
# task: starts a task on the phone through `aa start` with the gateway http://127.0.0.1:P (the app's own default is
#   the emulator's 10.0.2.2:8110, which a phone cannot reach).
# stop: stops the runner and the gateway deploy started.
#
# --host H: the machine the phone is on (ssh). Its tools come from the files in PHONE_HOST_ENV (default:
#   /data/oniro/env.sh /data/oniro/phone-env.sh, those that exist). --serial: else ONIRO_DEVICE_SERIAL, else the
#   first line of ~/phone-signing/serial on the phone's machine. Signing material stays in that machine's
#   ~/.ohos/config and is never copied or printed.
# Exit codes (deploy, task, stop): 0 done, 2 usage or missing tool, 3 build, 4 signing, 5 install, 6 gateway,
#   7 runner, or check's code when the final check fails.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
STAGE="$ROOT/dist/phone-demo"
STATE="$ROOT/dist/phone-demo-state"
REMOTE_DIR=blindfold-phone-demo # under the remote home
AGENT=org.blindfold.agent
NAMES=(agent agent-test assistant chat bank shop checkin)

log() { echo "phone-demo: $*"; }
die() { local code=$1; shift; echo "phone-demo: $*" >&2; exit "$code"; }

ACTION=${1:-}
case "$ACTION" in deploy|check|task|stop|up) ;; *) die 2 "usage: $0 deploy|check|task|stop [--host H] [--serial S] [--port P] (see the header)" ;; esac
shift
ARGS=("$@")
HOST="" SERIAL=${ONIRO_DEVICE_SERIAL:-} PORT=8115 EMULATOR=0 BUILD=1 PLANNER=deepseek ENV_FILE="" BLINDFOLD=on TASK=""
while [ $# -gt 0 ]; do
  case "$1" in
    --host) HOST=${2:?--host needs a machine}; shift 2 ;;
    --serial) SERIAL=${2:?--serial needs a device serial}; shift 2 ;;
    --port) PORT=${2:?--port needs a port}; shift 2 ;;
    --emulator) EMULATOR=1; shift ;;
    --no-build) BUILD=0; shift ;;
    --planner) PLANNER=${2:?--planner needs script or deepseek}; shift 2 ;;
    --env-file) ENV_FILE=${2:?--env-file needs a file}; shift 2 ;;
    --blindfold) BLINDFOLD=${2:?--blindfold needs on or off}; shift 2 ;;
    -h|--help) sed -n '2,38p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) die 2 "unknown argument: $1" ;;
    *) [ "$ACTION" = task ] && [ -z "$TASK" ] || die 2 "unexpected argument: $1"; TASK=$1; shift ;;
  esac
done
case "$PLANNER" in script|deepseek) ;; *) die 2 "--planner is script or deepseek, not $PLANNER" ;; esac
case "$BLINDFOLD" in on|off) ;; *) die 2 "--blindfold is on or off, not $BLINDFOLD" ;; esac
[ "$ACTION" != task ] || [ -n "$TASK" ] || die 2 "task needs the task text"
if [ "$ACTION" = deploy ] || [ "$ACTION" = up ]; then
  [ "$PLANNER" = script ] || [ -n "$ENV_FILE" ] ||
    die 2 "deploy runs DeepSeek: pass --env-file F with DEEPSEEK_API_KEY (or --planner script for no model)"
fi
# Whether env file $1 sets DEEPSEEK_API_KEY (the value is never read into this script).
KEY_LINE='^[[:space:]]*DEEPSEEK_API_KEY[[:space:]]*=[[:space:]]*[^[:space:]]'

bundle_of() {
  case "$1" in
    agent|agent-test) echo "$AGENT" ;;
    assistant) echo org.blindfold.assistant ;;
    chat) echo org.blindfold.fixture.chat ;;
    bank) echo org.blindfold.fixture.bank ;;
    shop) echo org.blindfold.fixture.shop ;;
    checkin) echo org.blindfold.fixture.checkin ;;
  esac
}

# --- On the build machine -----------------------------------------------------------------------------------------

# Builds the seven HAPs into dist/ (the test HAP into dist/agent-test.hap, signed for the emulator like the rest).
build() {
  "$ROOT/scripts/build-haps.sh" agent assistant chat bank shop checkin || die 3 "build-haps.sh failed"
  local out
  out=$(cd "$ROOT/device" && oniro-app build --module entry@ohosTest --json 2>&1) ||
    { echo "$out" | tail -20 >&2; die 3 "building the agent's test HAP failed"; }
  local hap="$ROOT/device/entry/build/default/outputs/ohosTest/entry-ohosTest-unsigned.hap"
  [ -f "$hap" ] || die 3 "no test HAP at $hap"
  out=$(oniro-app sign --hap "$hap" --out "$ROOT/dist/agent-test.hap" 2>&1) ||
    { echo "$out" | grep -iE 'error' >&2 || true; die 3 "signing the test HAP for the emulator failed"; }
  log "built dist/agent-test.hap"
}

# Copies dist/<name>.hap into the stage (for a phone with compileSdkType HarmonyOS) and writes manifest.tsv:
# name, bundle, versionCode, sha256 of the staged file. Line 1: commit <sha>[-dirty].
stage() {
  local kind=$1
  rm -f "${STAGE:?}"/*.hap "$STAGE/manifest.tsv"
  mkdir -p "$STAGE"
  local commit
  commit=$(git -C "$ROOT" rev-parse HEAD)
  [ -z "$(git -C "$ROOT" status --porcelain --untracked-files=no)" ] || commit="$commit-dirty"
  echo "commit	$commit" >"$STAGE/manifest.tsv"
  for name in "${NAMES[@]}"; do
    [ -f "$ROOT/dist/$name.hap" ] || die 3 "missing dist/$name.hap (deploy without --no-build builds it)"
    python3 - "$ROOT/dist/$name.hap" "$STAGE/$name.hap" "$kind" "$name" >>"$STAGE/manifest.tsv" <<'PY' ||
import hashlib, json, shutil, sys, zipfile
src, dst, kind, name = sys.argv[1:]
with zipfile.ZipFile(src) as zi:
    module = json.loads(zi.read("module.json"))
app = module["app"]
if kind == "phone":
    # A rewritten zip loses the emulator signature, which signing for the phone replaces anyway.
    app["compileSdkType"] = "HarmonyOS"
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, "w") as zo:
        for info in zi.infolist():
            data = zi.read(info.filename)
            if info.filename == "module.json":
                data = json.dumps(module, separators=(",", ":")).encode()
            zo.writestr(info, data, compress_type=info.compress_type)
else:
    shutil.copyfile(src, dst)
sha = hashlib.sha256(open(dst, "rb").read()).hexdigest()
print(f"{name}\t{app['bundleName']}\t{app['versionCode']}\t{sha}")
PY
      die 3 "staging $name failed"
  done
  log "staged ${#NAMES[@]} HAPs for the $kind in dist/phone-demo ($commit)"
}

# Copies what the phone's machine needs (no build there) to H:~/blindfold-phone-demo.
push() {
  local list
  list=$(mktemp)
  { echo scripts/phone-demo.sh; echo scripts/phone-runner.sh; echo scripts/runner-apps.mjs
    git -C "$ROOT" ls-files gateway core/src
    (cd "$ROOT" && ls dist/phone-demo/*); } >"$list"
  rsync -a --files-from="$list" "$ROOT/" "$HOST:$REMOTE_DIR/" || { rm -f "$list"; die 2 "copying to $HOST failed"; }
  rm -f "$list"
  log "copied the staged HAPs, scripts, gateway and core/src to $HOST:~/$REMOTE_DIR"
}

# Runs this script's ACTION (deploy runs `up`) on the phone's machine with the same arguments minus --host.
remote() {
  local action=$1 args=() skip=0 a
  for a in "${ARGS[@]}"; do
    if [ "$skip" = 1 ]; then skip=0; continue; fi
    [ "$a" = --host ] && { skip=1; continue; }
    args+=("$a")
  done
  local envs=${PHONE_HOST_ENV:-/data/oniro/env.sh /data/oniro/phone-env.sh} quoted=""
  # printf with no arguments still prints one '' word, so quote only when there are arguments.
  [ ${#args[@]} = 0 ] || quoted=$(printf '%q ' "${args[@]}")
  # shellcheck disable=SC2029  # expanded here on purpose: the remote side gets quoted words
  ssh "$HOST" "for f in $envs; do [ -f \"\$f\" ] && . \"\$f\"; done; cd ~/$REMOTE_DIR && \
    bash scripts/phone-demo.sh $action $quoted"
}

if [ -n "$HOST" ] && [ "$ACTION" != up ]; then
  if [ "$ACTION" = deploy ]; then
    if [ "$PLANNER" = deepseek ]; then
      # shellcheck disable=SC2029  # the file name is quoted for the remote shell
      ssh "$HOST" "grep -Eq '$KEY_LINE' $(printf '%q' "$ENV_FILE")" ||
        die 2 "no DEEPSEEK_API_KEY in $HOST:$ENV_FILE"
    fi
    if [ "$BUILD" = 1 ]; then build; fi
    stage "$([ "$EMULATOR" = 1 ] && echo emulator || echo phone)"
    push
    remote up
    exit $?
  fi
  status=0
  remote "$ACTION" || status=$?
  if [ "$ACTION" = check ] && [ -f "$STAGE/manifest.tsv" ]; then
    here=$(git -C "$ROOT" rev-parse HEAD)
    there=$(ssh "$HOST" "sed -n 's/^commit\t//p' ~/$REMOTE_DIR/dist/phone-demo/manifest.tsv" 2>/dev/null || true)
    if [ "${there%-dirty}" = "$here" ]; then
      echo "ok    deployed build is this checkout ($there)"
    else
      echo "FAIL  deployed build ${there:-unknown} is not this checkout ($here)"
      [ "$status" != 0 ] || status=11
    fi
  fi
  exit "$status"
fi

if [ "$PLANNER" = deepseek ] && { [ "$ACTION" = deploy ] || [ "$ACTION" = up ]; }; then
  grep -Eq "$KEY_LINE" "$ENV_FILE" 2>/dev/null || die 2 "no DEEPSEEK_API_KEY in $ENV_FILE"
fi
if [ "$ACTION" = deploy ]; then
  if [ "$BUILD" = 1 ]; then build; fi
  stage "$([ "$EMULATOR" = 1 ] && echo emulator || echo phone)"
  ACTION=up
fi

# --- On the phone's machine ---------------------------------------------------------------------------------------

if [ -z "$SERIAL" ] && [ "$EMULATOR" = 0 ] && [ -f "$HOME/phone-signing/serial" ]; then
  SERIAL=$(head -n 1 "$HOME/phone-signing/serial")
fi
[ -n "$SERIAL" ] || die 2 "no device: pass --serial, set ONIRO_DEVICE_SERIAL or write ~/phone-signing/serial"
export ONIRO_DEVICE_SERIAL=$SERIAL # oniro-app then asks only this device, not every hdc target
HDC=${HDC:-$(command -v hdc || oniro-app hdc --path 2>/dev/null || true)}
[ -n "$HDC" ] && [ -x "$HDC" ] || die 2 "hdc not found (set HDC, or put oniro-app on PATH)"
export HDC
mkdir -p "$STATE"
RUNNER_LOG="$STATE/runner.log"
DEPLOYED="$STATE/deployed.tsv"
GATEWAY_PID_FILE="$STATE/gateway.pid"

dev() { "$HDC" -t "$SERIAL" shell "$@" 2>&1 | tr -d '\r'; }
reachable() { [ "$(dev echo ready)" = ready ]; }
# "<versionCode> <updateTime> <module names, comma-separated>" of an installed bundle, or nothing.
installed() {
  dev bm dump -n "$1" | python3 -c '
import json, sys
t = sys.stdin.read()
try:
    d = json.loads(t[t.index("{"):])
except ValueError:
    sys.exit(0)
print(d.get("versionCode"), d.get("updateTime"), ",".join(d.get("moduleNames", [])))'
}
aams_clients() { dev hidumper -s AccessibilityManagerService -a -c | sed -n 's/^ *bundleName: *//p'; }
gateway_pid() { [ -f "$GATEWAY_PID_FILE" ] && cat "$GATEWAY_PID_FILE" || true; }
is_our_gateway() { [ -n "${1:-}" ] && ps -o command= -p "$1" 2>/dev/null | grep 'src/main.ts' >/dev/null; }
health() { curl -sf --max-time 3 "http://127.0.0.1:$PORT/api/health"; }

check() {
  local first=0 line
  fail() { echo "FAIL  $2"; [ "$first" != 0 ] || first=$1; }
  ok() { echo "ok    $*"; }
  if ! reachable; then
    fail 10 "phone $SERIAL is not reachable over hdc"
  else
    ok "phone reachable"
    if [ ! -f "$DEPLOYED" ]; then
      fail 11 "nothing deployed from here yet ($DEPLOYED is missing)"
    else
      local name bundle code time now
      while IFS=$'\t' read -r name bundle code time; do
        now=$(installed "$bundle")
        if [ -z "$now" ]; then
          fail 11 "$name ($bundle) is not installed"
        elif [ "$name" = agent-test ]; then
          case ",${now##* }," in *,entry_test,*) ok "$name installed" ;; *) fail 11 "$name: the runner module entry_test is not installed" ;; esac
        elif [ "${now%% *}" != "$code" ] || [ "$(echo "$now" | cut -d' ' -f2)" != "$time" ]; then
          fail 11 "$name ($bundle) is not the deployed build (installed: versionCode/updateTime $(echo "$now" | cut -d' ' -f1-2), deployed: $code $time)"
        else
          ok "$name installed, the deployed build (versionCode $code)"
        fi
      done <"$DEPLOYED"
    fi
    if "$ROOT/scripts/phone-runner.sh" status --serial "$SERIAL" --log "$RUNNER_LOG" >/dev/null 2>&1 &&
      grep -qs 'blindfold-runner: ready' "$RUNNER_LOG"; then
      ok "runner running and ready"
    else
      fail 12 "runner is not running or never reported ready (scripts/phone-demo.sh deploy starts it)"
    fi
    if "$HDC" -t "$SERIAL" fport ls 2>&1 | tr -d '\r' | grep -F "$SERIAL" | grep -F "tcp:$PORT tcp:$PORT" | grep Reverse >/dev/null; then
      ok "phone 127.0.0.1:$PORT forwarded to this machine"
    else
      fail 13 "phone port $PORT is not forwarded (hdc rport)"
    fi
  fi
  local body=""
  if body=$(health); then
    ok "gateway healthy on 127.0.0.1:$PORT"
  else
    fail 14 "no gateway on 127.0.0.1:$PORT"
  fi
  if [ "$first" != 10 ]; then
    if dev hidumper -s ScreenlockService -a -all | grep -E '^[[:space:]]*\*[[:space:]]*screenLocked[[:space:]]+false' >/dev/null; then
      ok "screen unlocked"
    else
      fail 15 "screen locked (unlock the phone)"
    fi
  fi
  if [ -n "$body" ]; then
    line=$(node -e '
      const h = JSON.parse(process.argv[1]);
      const left = (h.capMicroUsd - h.spentMicroUsd) / 1e6;
      console.log(`${h.planner} ${left > 0 ? 1 : 0} $${left.toFixed(2)} of $${(h.capMicroUsd / 1e6).toFixed(2)}`);
    ' "$body")
    local planner=${line%% *} rest=${line#* }
    local key=no envfile
    envfile=$(sed -n 's/^env_file=//p' "$STATE/gateway.env" 2>/dev/null || true)
    if [ -n "$envfile" ] && grep -Eq "$KEY_LINE" "$envfile"; then
      key=yes
    fi
    if [ "$planner" = deepseek ] && [ "$key" = no ]; then
      fail 16 "DEEPSEEK key present: no (planner deepseek)"
    else
      ok "DEEPSEEK key present: $key (planner $planner)"
    fi
    if [ "${rest%% *}" = 1 ] || [ "$planner" != deepseek ]; then
      ok "spend left ${rest#* }"
    else
      fail 17 "spend left ${rest#* }"
    fi
  fi
  return "$first"
}

if [ "$ACTION" = check ]; then
  status=0
  check || status=$?
  exit "$status"
fi

if [ "$ACTION" = task ]; then
  reachable || die 10 "phone $SERIAL is not reachable over hdc"
  quoted=$(printf '%s' "$TASK" | sed "s/'/'\\\\''/g")
  out=$(dev "aa start -b $AGENT -a EntryAbility --ps task '$quoted' --ps blindfold $BLINDFOLD --ps gateway http://127.0.0.1:$PORT")
  case "$out" in *"start ability successfully"*) log "task started (log: $RUNNER_LOG)" ;; *) die 7 "aa start failed: $out" ;; esac
  exit 0
fi

stop_gateway() {
  local pid
  pid=$(gateway_pid)
  if is_our_gateway "$pid"; then
    kill "$pid"
    while kill -0 "$pid" 2>/dev/null; do sleep 0.2; done
    log "stopped the gateway (pid $pid)"
  fi
  rm -f "$GATEWAY_PID_FILE"
}

if [ "$ACTION" = stop ]; then
  "$ROOT/scripts/phone-runner.sh" stop --serial "$SERIAL" --log "$RUNNER_LOG" || true
  stop_gateway
  exit 0
fi

# up: sign, install, gateway, runner, check.
[ -f "$STAGE/manifest.tsv" ] || die 2 "nothing staged in $STAGE (run deploy)"
reachable || die 10 "phone $SERIAL is not reachable over hdc"
if "$ROOT/scripts/phone-runner.sh" status --serial "$SERIAL" --log "$RUNNER_LOG" >/dev/null 2>&1; then
  "$ROOT/scripts/phone-runner.sh" stop --serial "$SERIAL" --log "$RUNNER_LOG" >/dev/null
  log "stopped the previous runner"
fi

if [ "$EMULATOR" = 1 ]; then
  for name in "${NAMES[@]}"; do cp "$STAGE/$name.hap" "$STATE/$name.hap"; done
else
  command -v oniro-app >/dev/null || die 2 "oniro-app is not on PATH (PHONE_HOST_ENV)"
  for name in "${NAMES[@]}"; do
    rm -f "$STATE/$name.hap"
    # One signing job at a time on this machine; oniro-app's output names files only, but print errors alone.
    out=$(flock "$HOME/.cache/phone-demo-sign.lock" oniro-app sign --harmonyos --hap "$STAGE/$name.hap" \
      --out "$STATE/$name.hap" 2>&1) && [ -s "$STATE/$name.hap" ] ||
      { echo "$out" | grep -iE '\[error\]|error:' >&2 || true; die 4 "signing $name for the phone failed"; }
    log "signed $name"
  done
fi

: >"$DEPLOYED.new"
for name in "${NAMES[@]}"; do
  out=$("$HDC" -t "$SERIAL" install -r "$STATE/$name.hap" 2>&1 | tr -d '\r')
  case "$out" in *"install bundle successfully"*) ;; *) die 5 "installing $name failed: $(echo "$out" | grep -o 'code:[0-9]*.*' || echo "$out")" ;; esac
  log "installed $name"
done
while IFS=$'\t' read -r name bundle code _sha; do
  [ "$name" != commit ] || continue
  now=$(installed "$bundle")
  [ -n "$now" ] || die 5 "$bundle is not installed after the install"
  printf '%s\t%s\t%s\t%s\n' "$name" "$bundle" "$code" "$(echo "$now" | cut -d' ' -f2)" >>"$DEPLOYED.new"
done <"$STAGE/manifest.tsv"
mv "$DEPLOYED.new" "$DEPLOYED"
if aams_clients | grep -x "$AGENT" >/dev/null; then
  die 5 "the agent's accessibility extension is on: it and the runner would both act (reinstall the agent alone)"
fi

stop_gateway
health >/dev/null && die 6 "port $PORT is in use by another process"
if [ ! -d "$ROOT/gateway/node_modules" ]; then
  (cd "$ROOT/gateway" && npm ci --no-audit --no-fund >"$STATE/npm-ci.log" 2>&1) ||
    die 6 "npm ci in gateway/ failed (see $STATE/npm-ci.log)"
fi
SCRIPT_FILE=""
[ "$PLANNER" = script ] && SCRIPT_FILE="$ROOT/gateway/test/e2e/golden-1.jsonl"
printf 'planner=%s\nenv_file=%s\n' "$PLANNER" "$ENV_FILE" >"$STATE/gateway.env"
(cd "$ROOT/gateway" && PLANNER=$PLANNER SCRIPT_FILE=$SCRIPT_FILE PORT=$PORT DATA_DIR=$STATE/gateway-data \
  ENV_FILE=${ENV_FILE:-/dev/null} exec nohup node_modules/.bin/tsx src/main.ts) >>"$STATE/gateway.log" 2>&1 </dev/null &
echo $! >"$GATEWAY_PID_FILE"
for _ in $(seq 1 40); do
  health >/dev/null && break
  kill -0 "$(gateway_pid)" 2>/dev/null || { tail -5 "$STATE/gateway.log" >&2; die 6 "the gateway exited"; }
  sleep 0.5
done
health >/dev/null || die 6 "the gateway did not answer on port $PORT within 20s"
log "gateway on 127.0.0.1:$PORT (planner $PLANNER, log $STATE/gateway.log)"

"$ROOT/scripts/phone-runner.sh" start --serial "$SERIAL" --source lookup --gateway-port "$PORT" --log "$RUNNER_LOG" ||
  die 7 "the runner did not start (log: $RUNNER_LOG)"

status=0
check || status=$?
[ "$status" = 0 ] || exit "$status"
log "ready. Start a task: scripts/phone-demo.sh task${HOST:+ --host $HOST} \"pay the landlord's invoice from the chat\""
