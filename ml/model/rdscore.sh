#!/usr/bin/env bash
# A run's predictions on realdev (the dev set every agent may score on) and masker's scorer at the given thresholds.
# Usage: ml/model/rdscore.sh <run name> <pod data dir> <local realdev ids prefix> [threshold...]
set -euo pipefail
RUN=${1:?run name}
DATA=${2:?pod data dir, e.g. data-v10}
IDS=${3:?realdev ids prefix from ids-cli.ts}
shift 3
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/out/rd/$RUN
mkdir -p "$OUT"
ssh gpu "cd /workspace/ml-model/code && [ -f ../runs/$RUN/pii.onnx ] || CUDA_VISIBLE_DEVICES= nice -n 10 \
  /root/ml-model/venv/bin/python export.py --run ../runs/$RUN --data ../$DATA 2>&1 | grep -v -i warn | tail -1"
rsync -rt "gpu:/workspace/ml-model/runs/$RUN/"{pii.onnx,config.json,metrics.json} "$OUT/"
"$HERE/py/.venv/bin/python" "$HERE/py/predict.py" --onnx "$OUT/pii.onnx" --ids "$IDS" --out "$OUT/realdev.jsonl" \
  --nodes "$HERE/../../eval/realdev/nodes.jsonl" > /dev/null
cd "$HERE/../../eval"
for t in "$@"; do
  npm run -s realdev:score -- --pred "$RUN=$OUT/realdev.jsonl" --threshold "$t" | grep -E "^floor \+"
done
