#!/usr/bin/env bash
# Puts the PII model (pii.ms + pii.json) into the agent HAP's rawfile folder before a device build.
#
#   scripts/fetch-model.sh --from DIR          copy DIR/pii.ms and DIR/pii.json
#   scripts/fetch-model.sh --release TAG       download both assets of release TAG of the team repo: with gh when
#                                              it is logged in (works while the repo is private), else with curl
#                                              from the public download URL (a fresh clone of the public repo)
#   scripts/fetch-model.sh --remove            take the model out again (the agent then masks with the rules only)
#
# The folder (device/entry/src/main/resources/rawfile/ml/) is gitignored: model files can be over 5 MB and stay out
# of git. Without a model in the HAP the phone's PII detector reports 'unavailable' and nothing changes.
# The model contract (int32 [1,64] token ids in, float32 [1,2] out, pii.json fields) is checked on the phone when
# the model loads; this script checks that both files are there, that pii.json is JSON and, when pii.json gives a
# sha256, that pii.ms has it. A model that fails a check is not put into the folder.
#
# Exit codes: 0 done; 2 usage or missing tool; 3 a file is missing or broken, the sha256 differs or the download
#             failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DEST="$ROOT/device/entry/src/main/resources/rawfile/ml"
# The release assets live in the team repo; a fork or a fresh clone fetches them from there.
REPO=Bogzx/hackatum26

die() { local code=$1; shift; echo "fetch-model: $*" >&2; exit "$code"; }

# Checks the model in folder $1 and copies it into DEST.
install_model() {
  local src=$1 want got
  for f in pii.ms pii.json; do [ -f "$src/$f" ] || die 3 "$src/$f not found"; done
  want=$(node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    process.stdout.write(typeof m.sha256 === "string" ? m.sha256 : "");' "$src/pii.json") \
    || die 3 "$src/pii.json is not JSON"
  if [ -n "$want" ]; then
    got=$(node -e '
      const h = require("crypto").createHash("sha256").update(require("fs").readFileSync(process.argv[1]));
      process.stdout.write(h.digest("hex"));' "$src/pii.ms")
    [ "$got" = "$want" ] || die 3 "pii.ms has sha256 $got, pii.json says $want"
  fi
  mkdir -p "$DEST"
  cp "$src/pii.ms" "$DEST/pii.ms"
  cp "$src/pii.json" "$DEST/pii.json"
}

[ $# -ge 1 ] || die 2 "usage: --from DIR | --release TAG | --remove"
case "$1" in
  --from)
    install_model "${2:?--from needs a folder}"
    ;;
  --release)
    TAG=${2:?--release needs a tag}
    TMP=$(mktemp -d)
    trap 'rm -f "$TMP/pii.ms" "$TMP/pii.json"; rmdir "$TMP"' EXIT
    if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
      gh release download "$TAG" --repo "$REPO" --pattern pii.ms --pattern pii.json --dir "$TMP" \
        || die 3 "release $TAG of $REPO has no pii.ms/pii.json, or this gh login cannot read $REPO"
    else
      command -v curl >/dev/null || die 2 "needs a logged-in gh or curl"
      for f in pii.ms pii.json; do
        curl -fsSL -o "$TMP/$f" "https://github.com/$REPO/releases/download/$TAG/$f" \
          || die 3 "could not download $f of release $TAG from $REPO (while the repo is private: gh auth login)"
      done
    fi
    install_model "$TMP"
    ;;
  --remove)
    rm -f "$DEST/pii.ms" "$DEST/pii.json"
    echo "fetch-model: removed the model; the agent masks with the rules only"
    exit 0
    ;;
  -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) die 2 "unknown argument: $1" ;;
esac

echo "fetch-model: $(wc -c < "$DEST/pii.ms") bytes pii.ms, $(tr -d '\n' < "$DEST/pii.json")"
