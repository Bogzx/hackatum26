#!/usr/bin/env bash
# The pre-registered small reviewer on one set: its prediction file in <out dir>/e9.jsonl (PREREG.md). Plain code:
# Node only, no ML runtime, no network, no label read.
#
#   ml/model/py/size/prereg.sh <set dir> <out dir>
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"
set_dir="$(cd "${1:?set dir}" && pwd)"
mkdir -p "${2:?out dir}"
out="$(cd "$2" && pwd)"
want="$(sed -n 's/^model sha256: `\([0-9a-f]*\)`.*/\1/p' "$here/PREREG.md")"
core="$(sed -n 's/^freeze commit: `\([0-9a-f]*\)`.*/\1/p' "$here/PREREG.md")"
model="$here/prereg/model.bfw"
[ -n "$want" ] && [ -n "$core" ] || { echo "prereg: PREREG.md names no candidate yet" >&2; exit 2; }
have="$(sha256sum "$model" | cut -d' ' -f1)"
[ "$want" = "$have" ] || { echo "prereg: model.bfw sha256 $have is not the pre-registered $want" >&2; exit 1; }
git -C "$repo" diff --quiet "$core" -- core eval/src scripts/ml ||
  { echo "prereg: core, eval/src or scripts/ml differ from the freeze commit $core" >&2; exit 1; }
cd "$repo/eval" && npx tsx ../ml/model/js/src/size-predict-cli.ts "$set_dir" "$model" "$out/e9.jsonl" "$core"
