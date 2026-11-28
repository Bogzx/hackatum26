#!/usr/bin/env bash
# The pre-registered House Rules rule on one set, with E6's control built from the same input. Reads no labels: the
# candidates and their slot kinds come from the set's screens (extract.ts at THIS checkout's core), the constants from
# ml/formula/constants.json (sha256 in ml/formula/PREREG.md). No network, no model, no GPU.
#
#   bash ml/formula/prereg.sh <set dir> <name> <e6 scores.jsonl> <out dir>
#
# <name> is frozen, pairs or dev. For frozen and pairs the checkout must be the registered scoring core and the scores
# file must have the sha256 registered in eval/gates/e6.md; dev skips both checks (development runs).
# <e6 scores.jsonl>: one line per candidate {"id", "start", "end", "logit", "g"}; it must hold exactly the candidates
# extract.ts finds, or apply.py stops.
# Writes <out>/pred/formula.jsonl and <out>/pred/e6.jsonl (each with a .meta.json naming the encoding core) and the
# intermediate candidates to <out>/work/. Fails closed; the scoring commands are in PREREG.md.
set -euo pipefail
SCORING_CORE=a8fa3d9c95b94963c6ba61dffb39feaf093dc672
FROZEN_SHA=ee0fc346f489ac7dd1ec034316ebadb53f46798062899bdf858869b5062e4a49
PAIRS_SHA=28eeebc566675d48f84a64bc246bc44b2509a3d58027efd3d74b7a7bef5fdee2
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
set_dir="$(realpath "${1:?set dir}")"
name="${2:?name: frozen, pairs or dev}"
scores="$(realpath "${3:?e6 scores}")"
out="$(realpath -m "${4:?out dir}")"
fail() { echo "prereg: $*" >&2; exit 1; }

want="$(sed -n 's/^constants sha256: `\([0-9a-f]*\)`.*/\1/p' "$here/PREREG.md")"
have="$(sha256sum "$here/constants.json" | cut -d' ' -f1)"
[ "$want" = "$have" ] || fail "constants.json sha256 $have is not the pre-registered $want"
core="$(git -C "$repo" rev-parse HEAD)"
input="$(sha256sum "$scores" | cut -d' ' -f1)"
case "$name" in
  frozen) registered=$FROZEN_SHA ;;
  pairs) registered=$PAIRS_SHA ;;
  dev) registered="" ;;
  *) fail "name must be frozen, pairs or dev, got $name" ;;
esac
if [ -n "$registered" ]; then
  [ "$core" = "$SCORING_CORE" ] || fail "checkout is at $core, the registered scoring core is $SCORING_CORE"
  [ "$input" = "$registered" ] || fail "scores sha256 $input is not the registered $registered ($name)"
fi
[ -f "$set_dir/screens.jsonl" ] && [ -f "$set_dir/nodes.jsonl" ] || fail "$set_dir needs screens.jsonl and nodes.jsonl"
mkdir -p "$out/work" "$out/pred"
(cd "$repo/eval" && npx tsx ../ml/formula/extract.ts --dir "$set_dir" > "$out/work/candidates.jsonl")
python3 "$here/apply.py" --constants "$here/constants.json" --scores "$scores" \
  --candidates "$out/work/candidates.jsonl" --out "$out/pred/formula.jsonl" --control-out "$out/pred/e6.jsonl" \
  --encoding-core "$core"
echo "prereg: $name, core $core, scores sha256 $input -> $out/pred/{formula,e6}.jsonl"
