#!/usr/bin/env bash
# One final candidate: export on the pod (CPU), convert + host check on dev1, prediction files for the frozen set
# and the pairs set from the ONNX twin, and the manifest. Scoring is a separate, once-only step.
# Usage: [DATA=data-v8 IDS=out/v8] ml/model/finalize.sh <run name> <threshold>
# DATA is the pod data dir the run trained on, IDS the local dir with the frozen-set and pairs ids of that encoding.
set -euo pipefail
RUN=${1:?run name}
THR=${2:?threshold chosen on dev}
DATA=${DATA:-data-v7}
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/out/final/$RUN
PY=$HERE/py/.venv/bin/python
IDS=$HERE/${IDS:-out}
mkdir -p "$OUT"
# The remote shell fails when export.py fails (pipefail there; grep finding no line is fine), and only artifacts
# written at or after the start of this export (the same mtime tick counts) are copied, so a failed export can
# never hand on an older run's files.
ssh gpu "set -o pipefail; cd /workspace/ml-model/code && touch ../runs/$RUN/.export-start && \
  CUDA_VISIBLE_DEVICES= nice -n 10 /root/ml-model/venv/bin/python export.py \
  --run ../runs/$RUN --data ../$DATA 2>&1 | { grep -v -i warn || true; } | tail -1 && \
  [ ! ../runs/$RUN/.export-start -nt ../runs/$RUN/pii.onnx ] && \
  [ ! ../runs/$RUN/.export-start -nt ../runs/$RUN/golden-io.json ]"
rsync -rt "gpu:/workspace/ml-model/runs/$RUN/"{pii.onnx,golden-io.json,config.json,metrics.json} "$OUT/"
"$HERE/convert.sh" "$OUT"
"$PY" "$HERE/py/predict.py" --onnx "$OUT/pii.onnx" --ids "$IDS/testset" --out "$OUT/testset.jsonl" \
  --nodes "$HERE/../../eval/testset/nodes.jsonl"
"$PY" "$HERE/py/predict.py" --onnx "$OUT/pii.onnx" --ids "$IDS/hardpairs" --out "$OUT/pairs.jsonl" \
  --nodes "$HERE/../../eval/pairs/nodes.jsonl"
SHA=$(sha256sum "$OUT/pii.ms" | cut -d' ' -f1)
"$PY" - "$OUT" "$RUN" "$THR" "$SHA" <<'PY'
import json, sys
out, run, thr, sha = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
cfg = json.load(open(f"{out}/config.json"))
json.dump({"encoder": cfg["encoder"], "seqLen": cfg["seq"], "vocab": cfg["vocab"], "threshold": thr,
           "version": run, "sha256": sha}, open(f"{out}/pii.json", "w"), indent=1)
json.dump({"size": f"{__import__('os').path.getsize(out + '/pii.ms') / 1e6:.2f} MB", "threshold": thr},
          open(f"{out}/meta.json", "w"))
print(open(f"{out}/pii.json").read())
PY
