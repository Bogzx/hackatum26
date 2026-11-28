#!/usr/bin/env bash
# The pre-registered House Rules rule on one set: E6's per-candidate scores in, a prediction file for the scorers out.
# Reads no labels: the slot kinds come from the set's screens (extract.ts --nodes), the constants from
# ml/formula/constants.json (sha256 in ml/formula/PREREG.md). No network, no model, no GPU.
#
#   ml/formula/prereg.sh <set dir> <e6 scores.jsonl> <out dir>
#
# <e6 scores.jsonl>: one line per candidate {"id", "start", "end", "logit", "g"} (E6's logit and its context net's g).
# Writes <out dir>/formula.jsonl. Score it with the set's own scorer, e.g. from eval/:
#   npm run testset:board -- <out dir> --types free-text      (test set; the board picks the matched threshold)
#   npm run pairs:score -- --pred formula=<out dir>/formula.jsonl
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
set_dir="$(cd "${1:?set dir}" && pwd)"
scores="$(cd "$(dirname "${2:?e6 scores}")" && pwd)/$(basename "$2")"
out="${3:?out dir}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
want="$(sed -n 's/^constants sha256: `\([0-9a-f]*\)`.*/\1/p' "$here/PREREG.md")"
have="$(sha256sum "$here/constants.json" | cut -d' ' -f1)"
if [ "$want" != "$have" ]; then
  echo "constants.json sha256 $have is not the pre-registered $want" >&2
  exit 1
fi
(cd "$repo/eval" && npx tsx ../ml/formula/extract.ts --dir "$set_dir" --nodes > "$out/kappa.jsonl")
python3 "$here/apply.py" --constants "$here/constants.json" --scores "$scores" --kappa "$out/kappa.jsonl" \
  --out "$out/formula.jsonl"
