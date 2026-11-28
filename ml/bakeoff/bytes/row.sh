#!/usr/bin/env bash
# row.sh <pod> <run> [budget] [--packed]: on the pod, export a BX run (ONNX, packed weights) and predict eval/devhard;
# fetch it; score it with the bake-off scorer on dev1 (ml/bakeoff/score.sh). Size = the packed weights file.
# --packed: every set predicted on CPU from bx.packed.npz (the weights the phone would ship), name <run>-packed.
# Timing is separate (time_bx.py on dev1), since time_onnx.py only runs ids-input models.
set -euo pipefail
POD=${1:?pod}; RUN=${2:?run}; BUDGET=${3:-105}; MODE=${4:-}
SCORER=${SCORER:-$HOME/Repo/hackatum26-bakeoff-scorer/ml/bakeoff/score.sh}
OUT=${OUT:-$(cd "$(dirname "$0")" && pwd)/out/$RUN}
PY=/root/d2/venv/bin/python  # gpu2; the 4090 pod (gpu) has /root/ml-model/venv
[ "$POD" = gpu ] && PY=/root/ml-model/venv/bin/python
mkdir -p "$OUT"
ssh "$POD" "cd /workspace/bakeoff-bytes && export CUDA_VISIBLE_DEVICES= && P=$PY && \
  { [ -f runs/$RUN/export.json ] || nice -n 10 \$P repo/ml/bakeoff/bytes/bx.py export --prep prep --run runs/$RUN \
      --pairs shared/devpairs-v2/pairs.jsonl --realdev-nodes shared/realdev/nodes.jsonl 2>&1 | grep -v -i warn | tail -1; } && \
  { [ -f runs/$RUN/devhard-pred.jsonl ] || nice -n 10 \$P repo/ml/bakeoff/bytes/bx.py predict --prep prep --run runs/$RUN \
      --keys keys/devhard.keys.jsonl --meta keys/devhard.meta.jsonl --nodes shared/devhard/nodes.jsonl \
      --out runs/$RUN/devhard-pred.jsonl; }"
if [ "$MODE" = --packed ]; then
  ssh "$POD" "cd /workspace/bakeoff-bytes && export CUDA_VISIBLE_DEVICES= && P=$PY && R=runs/$RUN && \
    Q=\"nice -n 10 \$P repo/ml/bakeoff/bytes/bx.py predict --prep prep --run \$R --packed\" && \
    \$Q --kidx prep/devpairs.kidx.npy --meta /workspace/shared/bakeoff/devpairs.meta.jsonl --out \$R/devpairs-pred.packed.jsonl && \
    \$Q --kidx prep/realdev.kidx.npy --meta /workspace/shared/bakeoff/realdev.meta.jsonl --nodes shared/realdev/nodes.jsonl \
      --out \$R/realdev-pred.packed.jsonl && \
    \$Q --kidx prep/heldout.kidx.npy --meta /workspace/shared/bakeoff/heldout.meta.jsonl --out \$R/heldout-pred.packed.jsonl && \
    \$Q --keys keys/devhard.keys.jsonl --meta keys/devhard.meta.jsonl --nodes shared/devhard/nodes.jsonl \
      --out \$R/devhard-pred.packed.jsonl"
  rsync -q "$POD:/workspace/bakeoff-bytes/runs/$RUN/"{config.json,bx.packed.npz,devpairs-pred.packed.jsonl,realdev-pred.packed.jsonl,heldout-pred.packed.jsonl,devhard-pred.packed.jsonl} "$OUT/"
  "$SCORER" --name "$RUN-packed" --devpairs "$OUT/devpairs-pred.packed.jsonl" --realdev "$OUT/realdev-pred.packed.jsonl" \
    --devhard "$OUT/devhard-pred.packed.jsonl" --heldout "$OUT/heldout-pred.packed.jsonl" --budget "$BUDGET" \
    --bytes "$OUT/bx.packed.npz" --json "$OUT/row.packed.json" 2>&1 | tail -4
  exit 0
fi
rsync -q "$POD:/workspace/bakeoff-bytes/runs/$RUN/"{config.json,metrics.json,export.json,bx.packed.npz,bx.onnx,dev-scores.npy,devpairs-pred.jsonl,realdev-pred.jsonl,heldout-pred.jsonl,devhard-pred.jsonl,realdev-pred.packed.jsonl,devpairs-pred.packed.jsonl} "$OUT/"
"$SCORER" --name "$RUN" --devpairs "$OUT/devpairs-pred.jsonl" --realdev "$OUT/realdev-pred.jsonl" \
  --devhard "$OUT/devhard-pred.jsonl" --heldout "$OUT/heldout-pred.jsonl" --budget "$BUDGET" \
  --bytes "$OUT/bx.packed.npz" --json "$OUT/row.json" 2>&1 | tail -4
