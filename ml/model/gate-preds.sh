#!/usr/bin/env bash
# Prediction files for the gate: R0 and each given ONNX model on the frozen set, the pairs set and realdev, all from
# this checkout's core (one encoding of the candidates for every model). Writes no score; masker scores.
# Usage: [PY=<python with faker, numpy, onnxruntime>] ml/model/gate-preds.sh <out dir> <name>=<pii.onnx> ...
# Out: <out>/CORE_COMMIT, PARITY, names.txt, ids/<set>.*, r0/<set>.jsonl, <name>/<set>.jsonl, SHA256SUMS.
# Stops when the parity check fails (parity-cli.ts).
set -euo pipefail
OUT=${1:?out dir}
shift
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
PY=${PY:-$HERE/py/.venv/bin/python}
mkdir -p "$OUT/ids" "$OUT/r0"
OUT=$(cd "$OUT" && pwd)
git -C "$ROOT" rev-parse HEAD > "$OUT/CORE_COMMIT"
git -C "$ROOT" status --porcelain -- core ml/model eval | grep -v node_modules > "$OUT/DIRTY" || true
(cd "$HERE/py" && "$PY" name_list.py "$OUT/names.txt")
for set in testset pairs realdev; do
  (cd "$HERE/js" && npx tsx src/ids-cli.ts "$ROOT/eval/$set/screens.jsonl" "$OUT/ids/$set")
  # train/serve parity at this checkout: the ids are the phone's (core's path) and the reference encoder agrees
  (cd "$HERE/js" && npx tsx src/parity-cli.ts "$ROOT/eval/$set/screens.jsonl" "$OUT/ids/$set") | tee -a "$OUT/PARITY"
  (cd "$HERE/js" && npx tsx src/r0-cli.ts "$ROOT/eval/$set/screens.jsonl" "$ROOT/eval/$set/nodes.jsonl" \
    "$OUT/names.txt" "$OUT/r0/$set.jsonl")
done
for spec in "$@"; do
  name=${spec%%=*}
  onnx=${spec#*=}
  mkdir -p "$OUT/$name"
  for set in testset pairs realdev; do
    (cd "$HERE/py" && "$PY" predict.py --onnx "$onnx" --ids "$OUT/ids/$set" --out "$OUT/$name/$set.jsonl" \
      --nodes "$ROOT/eval/$set/nodes.jsonl")
  done
done
(cd "$OUT" && find . -name '*.jsonl' -o -name '*.bin' -o -name names.txt | sort | xargs sha256sum > SHA256SUMS)
echo "core $(cat "$OUT/CORE_COMMIT"), files in $OUT"
