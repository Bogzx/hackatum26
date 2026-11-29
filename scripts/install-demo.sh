#!/usr/bin/env bash
# Installs the Blindfold demo on an emulator and turns the agent's accessibility extension on.
#
#   scripts/install-demo.sh [--serial HOST:PORT] [--dist DIR] [--agent HAP] [--assistant HAP] [--helper HAP]
#                           [--chat HAP] [--bank HAP] [--shop HAP] [--checkin HAP] [--reset-fixtures] [--clean]
#
# Serial: --serial, else ONIRO_DEVICE_SERIAL (emulator instance N = 127.0.0.1:$((55555+N))).
# HAPs: each flag, else DIR/<agent|assistant|helper|chat|bank|shop|checkin>.hap (DIR defaults to dist/, filled by scripts/build-haps.sh).
# Installs agent (House Rules), assistant (Agent Assistant), helper, chat, bank, shop, checkin in that order, starts the helper (it calls accessibility.config.enableAbility
# for org.blindfold.agent's extension), then checks the accessibility service lists the agent as a connected client
# with the retrieve and gesture capabilities (after a reinstall it can be listed with none). Before the helper it
# wakes the screen, keeps it on until the next reboot and swipes the lock screen away.
# Safe to rerun, also after an emulator restart (which turns the extension off): an install replaces the old app,
# and the helper counts "already on" as on.
#   --reset-fixtures  uninstall chat, bank, shop and checkin first, so the chat is back to its seeded messages
#   --clean           uninstall all seven first (needed when the installed HAPs were signed with other keys)
#
# Exit codes: 0 ready; 2 usage, missing tool or HAP; 3 device not reachable (or its log level or log clear failed);
#             4 an install failed;
#             5 the helper did not report the extension enabled; 6 the extension is enabled but not connected with
#             its capabilities; 7 the screen stayed locked.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
AGENT_BUNDLE=org.blindfold.agent
ASSISTANT_BUNDLE=org.blindfold.assistant
HELPER_BUNDLE=org.blindfold.helper
# The agent bundle's name in Settings (device/AppScope app_name).
HOUSE_LABEL="House Rules"
CHAT_BUNDLE=org.blindfold.fixture.chat
BANK_BUNDLE=org.blindfold.fixture.bank
SHOP_BUNDLE=org.blindfold.fixture.shop
CHECKIN_BUNDLE=org.blindfold.fixture.checkin
ENABLE_TIMEOUT_S=15
UNLOCK_TIMEOUT_S=10
SCREEN_ON_MS=86400000

SERIAL=${ONIRO_DEVICE_SERIAL:-}
DIST="$ROOT/dist"
AGENT_HAP="" ASSISTANT_HAP="" HELPER_HAP="" CHAT_HAP="" BANK_HAP="" SHOP_HAP="" CHECKIN_HAP=""
RESET_FIXTURES=0 CLEAN=0
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs HOST:PORT}; shift 2 ;;
    --dist) DIST=${2:?--dist needs a folder}; shift 2 ;;
    --agent) AGENT_HAP=${2:?}; shift 2 ;;
    --assistant) ASSISTANT_HAP=${2:?}; shift 2 ;;
    --helper) HELPER_HAP=${2:?}; shift 2 ;;
    --chat) CHAT_HAP=${2:?}; shift 2 ;;
    --bank) BANK_HAP=${2:?}; shift 2 ;;
    --shop) SHOP_HAP=${2:?}; shift 2 ;;
    --checkin) CHECKIN_HAP=${2:?}; shift 2 ;;
    --reset-fixtures) RESET_FIXTURES=1; shift ;;
    --clean) CLEAN=1; shift ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "install-demo: unknown argument: $1" >&2; exit 2 ;;
  esac
done
AGENT_HAP=${AGENT_HAP:-$DIST/agent.hap}
ASSISTANT_HAP=${ASSISTANT_HAP:-$DIST/assistant.hap}
HELPER_HAP=${HELPER_HAP:-$DIST/helper.hap}
CHAT_HAP=${CHAT_HAP:-$DIST/chat.hap}
BANK_HAP=${BANK_HAP:-$DIST/bank.hap}
SHOP_HAP=${SHOP_HAP:-$DIST/shop.hap}
CHECKIN_HAP=${CHECKIN_HAP:-$DIST/checkin.hap}

log() { echo "install-demo: $*"; }
die() { local code=$1; shift; echo "install-demo: $*" >&2; exit "$code"; }

[ -n "$SERIAL" ] || die 2 "no device: pass --serial HOST:PORT or set ONIRO_DEVICE_SERIAL"
command -v oniro-app >/dev/null || die 2 "oniro-app is not on PATH (see docs/DEV-LOOP.md)"
for hap in "$AGENT_HAP" "$ASSISTANT_HAP" "$HELPER_HAP" "$CHAT_HAP" "$BANK_HAP" "$SHOP_HAP" "$CHECKIN_HAP"; do
  [ -f "$hap" ] || die 2 "missing HAP: $hap (run scripts/build-haps.sh or pass its path)"
done
HDC=$(oniro-app hdc --path) || die 2 "oniro-app could not locate hdc"
export ONIRO_DEVICE_SERIAL=$SERIAL

# hdc exits 0 even when the device is gone or the command failed, so callers check the output.
dev() { "$HDC" -t "$SERIAL" shell "$@" 2>&1 | tr -d '\r'; }

[ "$(dev echo ready)" = ready ] || die 3 "device $SERIAL is not reachable (start it: oniro-app emulator start --instance N)"

uninstall() {
  # Not installed is fine here; anything else is reported by the install that follows.
  oniro-app app uninstall "$1" >/dev/null 2>&1 || true
}
if [ "$CLEAN" = 1 ]; then
  log "uninstalling all seven apps"
  for b in "$AGENT_BUNDLE" "$ASSISTANT_BUNDLE" "$HELPER_BUNDLE" "$CHAT_BUNDLE" "$BANK_BUNDLE" "$SHOP_BUNDLE" "$CHECKIN_BUNDLE"; do uninstall "$b"; done
elif [ "$RESET_FIXTURES" = 1 ]; then
  log "uninstalling chat, bank, shop and checkin (reset to seeded data)"
  uninstall "$CHAT_BUNDLE"; uninstall "$BANK_BUNDLE"; uninstall "$SHOP_BUNDLE"; uninstall "$CHECKIN_BUNDLE"
fi

install() {
  local name=$1 hap=$2 out
  if ! out=$(oniro-app app install "$hap" 2>&1); then
    echo "$out" >&2
    die 4 "installing $name ($hap) failed; if the installed app was signed with other keys, rerun with --clean"
  fi
  log "installed $name ($hap)"
}
install agent "$AGENT_HAP"
install assistant "$ASSISTANT_HAP"
install helper "$HELPER_HAP"
install chat "$CHAT_HAP"
install bank "$BANK_HAP"
install shop "$SHOP_HAP"
install checkin "$CHECKIN_HAP"

# The agent's client block in the service dump: bundleName comes first, capabilities a few lines later.
agent_capabilities() {
  dev "hidumper -s AccessibilityManagerService -a -c" |
    awk -v b="bundleName: $AGENT_BUNDLE" '$0 ~ b"$" { on = 1 } on && /capabilities:/ { print; exit }'
}
agent_connected() {
  local caps
  caps=$(agent_capabilities)
  case "$caps" in *retrieve/*) ;; *) return 1 ;; esac
  case "$caps" in *gesture/*) ;; *) return 1 ;; esac
}

# A booted emulator shows the lock screen, and the screen turns off and locks after 10 minutes without input. The
# agent then sees only the lock screen (no apps), so wake the screen, keep it on until the next reboot, and swipe
# the lock screen away until the screenlock service says unlocked.
screen_locked() {
  dev "hidumper -s ScreenlockService -a -all" | awk '$2 == "screenLocked" { print $3; exit }'
}
log "waking and unlocking the screen"
dev "power-shell wakeup" >/dev/null
deadline=$((SECONDS + UNLOCK_TIMEOUT_S))
until [ "$(screen_locked)" = false ]; do
  [ $SECONDS -lt $deadline ] ||
    die 7 "the screen is still locked after ${UNLOCK_TIMEOUT_S}s (screenLocked='$(screen_locked)'; a PIN cannot be swiped away)"
  oniro-app input --type swipe --fx 0.5 --fy 0.85 --fx2 0.5 --fy2 0.25 >/dev/null 2>&1 || true
  sleep 1
done
# After the unlock: unlocking drops an override set while the screen was locked.
dev "power-shell timeout -o $SCREEN_ON_MS" >/dev/null

# The helper's result line is an Info log. With the device's global log level raised it is dropped, and the wait
# below times out although the helper turned the extension on (seen on an emulator, 2026-11-28). Info is the default.
out=$(dev "hilog -b I")
case "$out" in *successfully*) ;; *) echo "$out" >&2; die 3 "could not set the device's log level to Info" ;; esac
# The wait streams the device's log, which first replays the whole buffer. On an emulator that ran for hours with
# raised buffers (`hilog -G 16M`: 45 MB took 162 s over hdc) the helper's line came long after the wait ended,
# although the helper had turned the extension on (2026-11-29). An empty buffer replays at once.
out=$(dev "hilog -r")
case "$out" in *successfully*) ;; *) echo "$out" >&2; die 3 "could not clear the device's log" ;; esac

log "starting the helper"
dev "aa force-stop $HELPER_BUNDLE" >/dev/null
out=$(dev "aa start -b $HELPER_BUNDLE -a EntryAbility")
case "$out" in *"start ability successfully"*) ;; *) echo "$out" >&2; die 5 "the helper did not start" ;; esac
# The helper logs one "result=" line per run, at least 0.5 s after it starts; --since 1 catches it even if it is
# logged before the wait begins, and the force-stop above rules out a line from an earlier run.
if ! said=$(oniro-app wait --log 'BlindfoldHelper: result=' --since 1 --timeout $((ENABLE_TIMEOUT_S * 1000)) 2>&1); then
  echo "$said" >&2
  die 5 "the helper reported no result within ${ENABLE_TIMEOUT_S}s"
fi
said=$(echo "$said" | grep -o 'result=.*' | tail -1)
log "helper: $said"
case "$said" in result=enabled*) ;; *) die 5 "the helper did not enable the extension ($said)" ;; esac

deadline=$((SECONDS + ENABLE_TIMEOUT_S))
until agent_connected; do
  [ $SECONDS -lt $deadline ] ||
    die 6 "no $AGENT_BUNDLE client with retrieve and gesture after ${ENABLE_TIMEOUT_S}s (dump: '$(agent_capabilities)')"
  sleep 0.5
done
# House Rules asks the owner in a banner over the app in front (device ui/house/ApprovalBanner.ets). That needs its
# notifications on and the "Banners" box ticked; a new app has banners off and no shell switch turns them on, so the
# box is ticked in Settings. Without banners the agent brings its own screen forward for the question, as before, so
# a failure here is a warning.
flat() { oniro-app dump layout --flat 2>/dev/null; }
# Reads the whole dump: with pipefail, a reader that stops early kills the writer and fails the pipe.
banners_row() { flat | awk '/Text "Banners"/ { getline; if (row == "") row = $0 } END { print row }'; }
banners_on() {
  dev "aa force-stop com.ohos.settings" >/dev/null
  dev "aa start -b com.ohos.settings -a com.ohos.settings.MainAbility" >/dev/null
  oniro-app wait --target-id systemui_notification_settings.title --timeout 8000 >/dev/null 2>&1 || return 1
  oniro-app input --type click --target-id systemui_notification_settings.title >/dev/null 2>&1 || return 1
  [ -n "$(flat)" ] || return 1
  local i row
  for i in 1 2 3 4 5 6 7 8; do
    case "$(flat)" in *"Text \"$HOUSE_LABEL\" #ManagementComponent-AppItemComponent_Text_appTitle"*) break ;; esac
    oniro-app input --type swipe --fx 0.5 --fy 0.85 --fx2 0.5 --fy2 0.35 >/dev/null 2>&1
    sleep 0.5
  done
  oniro-app input --type click --target "$HOUSE_LABEL" >/dev/null 2>&1 || return 1
  for i in 1 2 3 4; do
    row=$(banners_row)
    case "$row" in *Checkbox*) break ;; esac
    oniro-app input --type swipe --fx 0.5 --fy 0.8 --fx2 0.5 --fy2 0.45 >/dev/null 2>&1
    sleep 0.5
  done
  case "$row" in *Checkbox*checkable*) ;; *Checkbox*checked*) return 0 ;; *) return 1 ;; esac
  local xy
  xy=$(printf '%s' "$row" | grep -oE 'c=[0-9.]+,[0-9.]+' | sed 's/c=//')
  oniro-app input --type click --fx "${xy%,*}" --fy "${xy#*,}" >/dev/null 2>&1 || return 1
  sleep 0.5
  case "$(banners_row)" in *Checkbox*checkable*) return 1 ;; *Checkbox*checked*) return 0 ;; *) return 1 ;; esac
}
log "turning House Rules' notification banners on"
agent_uid=$(dev "bm dump -n $AGENT_BUNDLE" | awk '/"uid"/ && uid == "" { gsub(/[^0-9]/, "", $2); uid = $2 } END { print uid }')
out=$(dev "anm setting -e $AGENT_BUNDLE:$agent_uid:1")
case "$out" in *success*) ;; *) log "warning: notifications not enabled for $AGENT_BUNDLE ($out)" ;; esac
if banners_on; then
  log "House Rules' banners are on"
else
  log "warning: could not tick House Rules' Banners in Settings; the agent will bring its screen forward to ask"
fi
dev "aa force-stop com.ohos.settings" >/dev/null

log "ready: $AGENT_BUNDLE's accessibility extension is connected on $SERIAL"
