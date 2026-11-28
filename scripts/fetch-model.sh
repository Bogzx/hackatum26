#!/usr/bin/env bash
# Puts the PII model (pii.ms + pii.json) into the agent HAP's rawfile folder before a device build.
#
#   scripts/fetch-model.sh --from DIR          copy DIR/pii.ms and DIR/pii.json
#   scripts/fetch-model.sh --release TAG       download both assets of GitHub release TAG (gh, read access)
#   scripts/fetch-model.sh --remove            take the model out again (the agent then masks with the rules only)
#
# The folder (device/entry/src/main/resources/rawfile/ml/) is gitignored: model files can be over 5 MB and stay out
# of git. Without a model in the HAP the phone's PII detector reports 'unavailable' and nothing changes.
# The model contract (int32 [1,64] token ids in, float32 [1,2] out, pii.json fields) is checked on the phone when
# the model loads; this script checks only that both files are there and that pii.json is JSON.
#
# Exit codes: 0 done; 2 usage or missing tool; 3 a file is missing or pii.json is broken.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DEST="$ROOT/device/entry/src/main/resources/rawfile/ml"

die() { local code=$1; shift; echo "fetch-model: $*" >&2; exit "$code"; }

[ $# -ge 1 ] || die 2 "usage: --from DIR | --release TAG | --remove"
case "$1" in
  --from)
    SRC=${2:?--from needs a folder}
    for f in pii.ms pii.json; do [ -f "$SRC/$f" ] || die 3 "$SRC/$f not found"; done
    mkdir -p "$DEST"
    cp "$SRC/pii.ms" "$DEST/pii.ms"
    cp "$SRC/pii.json" "$DEST/pii.json"
    ;;
  --release)
    TAG=${2:?--release needs a tag}
    command -v gh >/dev/null || die 2 "gh is not on PATH"
    mkdir -p "$DEST"
    gh release download "$TAG" --repo "$(cd "$ROOT" && gh repo view --json nameWithOwner -q .nameWithOwner)" \
      --pattern pii.ms --pattern pii.json --dir "$DEST" --clobber || die 3 "release $TAG has no pii.ms/pii.json"
    ;;
  --remove)
    rm -f "$DEST/pii.ms" "$DEST/pii.json"
    echo "fetch-model: removed the model; the agent masks with the rules only"
    exit 0
    ;;
  -h|--help) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) die 2 "unknown argument: $1" ;;
esac

node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$DEST/pii.json" \
  || die 3 "$DEST/pii.json is not JSON"
echo "fetch-model: $(wc -c < "$DEST/pii.ms") bytes pii.ms, $(tr -d '\n' < "$DEST/pii.json")"
