#!/usr/bin/env bash
# Signs the demo HAPs for a real HarmonyOS phone with AppGallery Connect debug material, then installs them.
#
#   scripts/sign-phone.sh [--serial S] [--dist DIR] [--no-install] [agent] [assistant] [chat] [bank] [shop]   (default: all five)
#
# Input: DIR/<name>.hap from scripts/build-haps.sh (DIR defaults to dist/). Those are signed for the emulator;
# hap-sign-tool replaces that signature. Output: DIR/phone/<name>.hap, then `hdc -t S install -r` for each.
# The helper is not signed: it needs system_basic, which a retail phone never grants.
#
# Signing files live in PHONE_SIGNING_DIR (default ~/phone-signing, mode 700), never in the repo:
#   key.p12          the keystore whose CSR was uploaded to AGC for the debug certificate
#   debug.cer        the debug certificate downloaded from AGC
#   <bundle>.p7b     one debug profile per bundle (org.blindfold.agent.p7b, org.blindfold.fixture.chat.p7b, ...)
#   pw               shell lines KEYSTORE_PWD=..., KEY_PWD=..., KEY_ALIAS=...
# Serial: --serial, else PHONE_SERIAL, else the first line of PHONE_SIGNING_DIR/serial.
# Tools: java on PATH; HAP_SIGN_TOOL, else lib/hap-sign-tool.jar next to hdc; HDC, else hdc on PATH, else
# `oniro-app hdc --path`.
#
# Exit codes: 0 signed (and installed), 2 usage, missing tool or signing file, 3 signing failed, 4 install failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DIST="$ROOT/dist"
SERIAL=${PHONE_SERIAL:-}
INSTALL=1
WANT=()
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL=${2:?--serial needs a device serial}; shift 2 ;;
    --dist) DIST=${2:?--dist needs a folder}; shift 2 ;;
    --no-install) INSTALL=0; shift ;;
    agent|assistant|chat|bank|shop) WANT+=("$1"); shift ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "sign-phone: unknown argument: $1" >&2; exit 2 ;;
  esac
done
[ ${#WANT[@]} -gt 0 ] || WANT=(agent assistant chat bank shop)

bundle_of() {
  case "$1" in
    agent) echo org.blindfold.agent ;;
    assistant) echo org.blindfold.assistant ;;
    chat) echo org.blindfold.fixture.chat ;;
    bank) echo org.blindfold.fixture.bank ;;
    shop) echo org.blindfold.fixture.shop ;;
  esac
}
missing() { echo "sign-phone: missing $1" >&2; exit 2; }

SIGN_DIR=${PHONE_SIGNING_DIR:-$HOME/phone-signing}
[ -d "$SIGN_DIR" ] || missing "signing folder $SIGN_DIR (set PHONE_SIGNING_DIR)"
for f in key.p12 debug.cer pw; do [ -f "$SIGN_DIR/$f" ] || missing "$SIGN_DIR/$f"; done
for name in "${WANT[@]}"; do
  [ -f "$SIGN_DIR/$(bundle_of "$name").p7b" ] || missing "$SIGN_DIR/$(bundle_of "$name").p7b (AGC debug profile for $name)"
  [ -f "$DIST/$name.hap" ] || missing "$DIST/$name.hap (run scripts/build-haps.sh $name)"
done
KEYSTORE_PWD='' KEY_PWD='' KEY_ALIAS=''
# shellcheck source=/dev/null
. "$SIGN_DIR/pw"
[ -n "$KEYSTORE_PWD" ] && [ -n "$KEY_PWD" ] && [ -n "$KEY_ALIAS" ] || missing "KEYSTORE_PWD, KEY_PWD or KEY_ALIAS in $SIGN_DIR/pw"

command -v java >/dev/null || missing "java on PATH"
HDC=${HDC:-$(command -v hdc || oniro-app hdc --path 2>/dev/null || true)}
[ -n "$HDC" ] && [ -x "$HDC" ] || missing "hdc (set HDC)"
TOOL=${HAP_SIGN_TOOL:-$(dirname "$HDC")/lib/hap-sign-tool.jar}
[ -f "$TOOL" ] || missing "hap-sign-tool.jar at $TOOL (set HAP_SIGN_TOOL)"
if [ "$INSTALL" = 1 ]; then
  [ -n "$SERIAL" ] || { [ -f "$SIGN_DIR/serial" ] && SERIAL=$(head -n 1 "$SIGN_DIR/serial"); }
  [ -n "$SERIAL" ] || missing "device serial (--serial, PHONE_SERIAL or $SIGN_DIR/serial)"
fi

mkdir -p "$DIST/phone"
for name in "${WANT[@]}"; do
  out="$DIST/phone/$name.hap"
  rm -f "$out"
  if ! log=$(java -jar "$TOOL" sign-app -mode localSign -signAlg SHA256withECDSA -signCode 1 \
      -keyAlias "$KEY_ALIAS" -keystoreFile "$SIGN_DIR/key.p12" -keystorePwd "$KEYSTORE_PWD" -keyPwd "$KEY_PWD" \
      -appCertFile "$SIGN_DIR/debug.cer" -profileFile "$SIGN_DIR/$(bundle_of "$name").p7b" \
      -inFile "$DIST/$name.hap" -outFile "$out" 2>&1) || [ ! -s "$out" ]; then
    echo "$log" | grep -E 'ERROR|error|Exception' >&2 || echo "$log" >&2
    echo "sign-phone: signing $name failed" >&2
    exit 3
  fi
  echo "sign-phone: $out (signed for $(bundle_of "$name"))"
done

[ "$INSTALL" = 1 ] || exit 0
for name in "${WANT[@]}"; do
  result=$("$HDC" -t "$SERIAL" install -r "$DIST/phone/$name.hap" 2>&1)
  if ! grep -q 'install bundle successfully' <<<"$result"; then
    echo "sign-phone: installing $name failed: $(grep -o 'code:[0-9]*.*' <<<"$result" || echo "$result")" >&2
    exit 4
  fi
  echo "sign-phone: installed $name on $SERIAL"
done
