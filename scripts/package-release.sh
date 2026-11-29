#!/usr/bin/env bash
# Builds the seven signed HAPs from a clean checkout and packs them for a GitHub release. It does not publish
# anything: attaching the zip to a release is a separate, deliberate step.
#
#   scripts/package-release.sh [--version V] [--allow-dirty]
#
# Writes dist/release/blindfold-<V>/ (agent.hap, assistant.hap, helper.hap, chat.hap, bank.hap, shop.hap, checkin.hap,
# SIGNING.txt from `oniro-app app verify`, INSTALL.txt, SHA256SUMS) and dist/release/blindfold-<V>-haps.zip with its
# .sha256.
# V defaults to `git describe --tags --always`. The tree must have no uncommitted changes to tracked files, so the
# HAPs match a commit (--allow-dirty skips that check and adds "-dirty" to V).
# The HAPs carry the OpenHarmony SDK's development signature: they install on the Oniro emulator and OpenHarmony
# development devices, not on retail HarmonyOS phones. The helper is signed system_basic (emulator only).
#
# Exit codes: 0 packed; 2 usage, missing tool or dirty tree; 3 build failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
VERSION="" ALLOW_DIRTY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --version) VERSION=${2:?--version needs a value}; shift 2 ;;
    --allow-dirty) ALLOW_DIRTY=1; shift ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "package-release: unknown argument: $1" >&2; exit 2 ;;
  esac
done
die() { local code=$1; shift; echo "package-release: $*" >&2; exit "$code"; }
for tool in git oniro-app zip sha256sum; do command -v "$tool" >/dev/null || die 2 "$tool is not on PATH"; done

# The HAPs scripts/build-haps.sh builds by default, all of which ship.
HAPS=(agent assistant helper chat bank shop checkin)

cd "$ROOT"
dirty=$(git status --porcelain --untracked-files=no)
if [ -n "$dirty" ] && [ "$ALLOW_DIRTY" = 0 ]; then
  echo "$dirty" >&2
  die 2 "tracked files have uncommitted changes; commit them or pass --allow-dirty"
fi
[ -n "$VERSION" ] || VERSION=$(git describe --tags --always)
[ -z "$dirty" ] || VERSION="$VERSION-dirty"
case "$VERSION" in *[!A-Za-z0-9._-]*) die 2 "version may contain only letters, digits, . _ -" ;; esac

NAME="blindfold-$VERSION"
REL="$ROOT/dist/release"
OUT="$REL/$NAME"
ZIP="$REL/$NAME-haps.zip"
[ ! -e "$OUT" ] && [ ! -e "$ZIP" ] || die 2 "$OUT or its zip exists already; pick another --version or move them away"
mkdir -p "$OUT"

echo "package-release: building $NAME from $(git rev-parse --short HEAD)"
"$ROOT/scripts/build-haps.sh" --out "$OUT" || die 3 "building the HAPs failed"

{
  echo "Blindfold $VERSION, commit $(git rev-parse HEAD)"
  echo "oniro-app $(oniro-app --version), built $(date -u +%Y-%m-%dT%H:%MZ)"
  echo
  # oniro-app prints absolute paths; keep only the file names (no build machine paths in the release).
  for h in "${HAPS[@]}"; do oniro-app app verify "$OUT/$h.hap" | sed "s|$OUT/||g"; echo; done
} >"$OUT/SIGNING.txt"

cat >"$OUT/INSTALL.txt" <<EOF
Blindfold $VERSION: the seven HAPs of the demo, for the Oniro emulator (OpenHarmony 7.0, API 26) or an
OpenHarmony development device.

  agent.hap   org.blindfold.agent         House Rules: the agent, its screens and the accessibility extension
  assistant.hap  org.blindfold.assistant  the Agent Assistant icon (opens the agent's screen)
  helper.hap  org.blindfold.helper        turns the extension on (signed system_basic: emulator only)
  chat.hap    org.blindfold.fixture.chat  Demo Chat, synthetic data
  bank.hap    org.blindfold.fixture.bank  Demo Bank, synthetic data
  shop.hap    org.blindfold.fixture.shop  Demo Shop, synthetic data
  checkin.hap org.blindfold.fixture.checkin  Demo Check-in, synthetic data

Check:    sha256sum -c SHA256SUMS
Install:  from a clone of the repository, with the emulator running:
            scripts/install-demo.sh --serial 127.0.0.1:55556 --dist <this folder>
          or by hand: hdc install agent.hap (then assistant, helper, chat, bank, shop, checkin), then start org.blindfold.helper once
          to turn the extension on (again after every emulator restart).
Signing:  SIGNING.txt (OpenHarmony SDK development certificate; not for retail HarmonyOS devices).
EOF

(cd "$OUT" && sha256sum "${HAPS[@]/%/.hap}" INSTALL.txt SIGNING.txt >SHA256SUMS)
(cd "$REL" && zip -q -r -X "$ZIP" "$NAME" && sha256sum "$(basename "$ZIP")" >"$(basename "$ZIP").sha256")

echo "package-release: ${ZIP#"$ROOT"/} ($(du -h "$ZIP" | cut -f1))"
echo "package-release: $(cat "$ZIP.sha256")"
echo "package-release: not published. To attach it to a release (the orchestrator decides):"
echo "  gh release create <tag> ${ZIP#"$ROOT"/} ${ZIP#"$ROOT"/}.sha256 --draft --title \"Blindfold $VERSION\""
