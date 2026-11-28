#!/usr/bin/env bash
# The tree reviewer's gate packet at a floor freeze commit: prediction files for the scored nodes of realdev, the
# frozen set and the pairs set, encoded on that commit's candidates, with the .meta.json eval's guard checks, and the
# realdev threshold. Prints counts and hashes only; scores nothing on the frozen or pairs set. Offline.
#   ml/bakeoff/trees/gate.sh <repo> <freeze commit> <model.bfgb> <out dir> [set ...]     (default: realdev testset pairs)
# <repo>: any clone or worktree that has the commit. TSX: a tsx binary (default <repo>/eval/node_modules/.bin/tsx).
# The code that runs: core/, eval/ and ml/model/ of the freeze commit, plus the files of this directory.
set -euo pipefail
REPO=$(realpath "${1:?repo}")
COMMIT=$(git -C "$REPO" rev-parse --verify "${2:?freeze commit}^{commit}")
MODEL=$(realpath "${3:?model.bfgb}")
OUT=$(realpath -m "${4:?out dir}")
shift 4
SETS=("$@")
[ ${#SETS[@]} -gt 0 ] || SETS=(realdev testset pairs)
HERE=$(cd "$(dirname "$0")" && pwd)
TSX=${TSX:-$REPO/eval/node_modules/.bin/tsx}
[ -x "$TSX" ] || { echo "gate: no tsx at $TSX (cd eval && npm ci, or set TSX)" >&2; exit 2; }
W=$(mktemp -d)
git -C "$REPO" archive "$COMMIT" core eval ml/model scripts/ml | tar -x -C "$W"
mkdir -p "$W/ml/bakeoff/trees" "$OUT"
cp "$HERE"/*.ts "$W/ml/bakeoff/trees/"
SHA=$(sha256sum "$MODEL" | cut -d' ' -f1)
for s in "${SETS[@]}"; do
  "$TSX" "$W/ml/bakeoff/trees/predict.ts" "$W/eval/$s/screens.jsonl" "$MODEL" "${PI:--}" --repeat 1 \
    --nodes "$W/eval/$s/nodes.jsonl" --out "$OUT/$s.jsonl" > /dev/null
  printf '{"encoding_core": "%s", "model": "trees-s100pc", "model_sha256": "%s"}\n' "$COMMIT" "$SHA" > "$OUT/$s.meta.json"
  echo "$s: $(wc -l < "$OUT/$s.jsonl") nodes"
done
if [ -f "$OUT/realdev.jsonl" ]; then
  for b in floor floor+17; do
    (cd "$W/ml/model/js" && "$TSX" src/rd-threshold-cli.ts "$OUT/realdev.jsonl" "$b" "$W/eval/realdev") |
      tee "$OUT/realdev-threshold-$b.json"
  done
  # eval's guard (stale candidates) on the file just made; realdev only
  (cd "$W/eval" && "$TSX" src/testset/cli.ts --dir realdev --candidates --pred "trees=$OUT/realdev.jsonl") ||
    { echo "gate: eval refused the realdev file" >&2; exit 3; }
fi
echo "$COMMIT" > "$OUT/CORE_COMMIT"
(cd "$OUT" && sha256sum -- *.jsonl *.meta.json CORE_COMMIT > SHA256SUMS && cat SHA256SUMS)
echo "model $SHA"
echo "GATE DONE, scratch copy in $W"
