#!/usr/bin/env bash
# The control for "trees or data": D1 (the bake-off's held-out reference recipe, seed 2) trained on exactly the rows
# the trees see, from the same screens and the same negative sampling, without the five held-out families and with
# every family. Run on a pod after data.sh.
#   ml/bakeoff/trees/ctrl_d1.sh <data.sh out dir> <work dir> <runs dir> <preds dir>
set -euo pipefail
DATA=$(realpath "${1:?data}")
W=$(realpath -m "${2:?work}")
RUNS=$(realpath -m "${3:?runs}")
PREDS=$(realpath -m "${4:?preds}")
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
PY=${PY:-/root/ml-model/venv/bin/python}
B=${BAKEOFF_BUNDLE:-/workspace/shared/bakeoff}
TSX="$ROOT/ml/model/js/node_modules/.bin/tsx"
export PATH=/workspace/node/bin:$PATH
mkdir -p "$W/shards" "$W/all" "$W/ho5" "$RUNS" "$PREDS"
if [ ! -f "$W/ho5/train.labels.bin" ]; then
(cd "$ROOT/ml/model/js" && {
  for k in $(seq 0 31); do echo "$DATA/shards/train-$k.jsonl $W/shards/train-$k --keep-neg 0.6 --seed $k"; done
  for k in $(seq 0 7); do echo "$DATA/shards/dev-$k.jsonl $W/shards/dev-$k"; done
  echo "${REALNEG:-/workspace/ml-model/repo-v13/ml/model/out/realneg.jsonl} $W/realneg"
  echo "${PAIRS_DIR:-/workspace/shared/devpairs-v2}/screens.jsonl $W/devpairs"
} | xargs -P 24 -L 1 nice -n 10 "$TSX" src/ids-cli.ts) > "$W/encode.log"
cp "$DATA/split.json" "$W/split.json"
# the same rows as the trees: labels must match byte for byte
for k in $(seq 0 31); do cmp "$W/shards/train-$k.labels.bin" "$DATA/shards/train-$k.labels.bin"; done
"$PY" - "$W" "$ROOT/ml/model/py" <<'PY'
import json, sys
from pathlib import Path
import numpy as np
w, code = Path(sys.argv[1]), sys.argv[2]
sys.path.insert(0, code)
import lofo
from templates import load_all
HELD = {"comms", "media", "orders", "travel", "wallet"}
family = {t.name: t.family for t in load_all().values()}
rn = [np.fromfile(w / "realneg.ids.bin", "<i4").reshape(-1, 64), np.fromfile(w / "realneg.labels.bin", np.uint8)]
for name, held in [("all", set()), ("ho5", HELD)]:
    for split, n in [("train", 32), ("dev", 8)]:
        with open(w / name / f"{split}.ids.bin", "wb") as ids, open(w / name / f"{split}.labels.bin", "wb") as lab, \
             open(w / name / f"{split}.meta.jsonl", "w", encoding="utf-8") as meta:
            for k in range(n):
                p = w / "shards" / f"{split}-{k}"
                x = np.fromfile(f"{p}.ids.bin", "<i4").reshape(-1, 64)
                y = np.fromfile(f"{p}.labels.bin", np.uint8)
                lines = open(f"{p}.meta.jsonl", encoding="utf-8").readlines()
                keep = np.array([lofo.family_of(json.loads(l)["template"].split("~")[0], family) not in held
                                 for l in lines]) if split == "train" else np.ones(len(y), bool)
                x[keep].tofile(ids)
                y[keep].tofile(lab)
                meta.writelines(l for l, kept in zip(lines, keep) if kept)
            if split == "train":
                for _ in range(30):
                    rn[0].tofile(ids)
                    rn[1].tofile(lab)
                    meta.writelines(open(w / "realneg.meta.jsonl", encoding="utf-8").readlines())
    # train.py reads the unseen-word split next to the data
    (w / name / "split.json").write_bytes((w / "split.json").read_bytes())
    for ext in ["ids.bin", "labels.bin", "meta.jsonl"]:
        link = w / name / f"devpairs.{ext}"
        link.unlink(missing_ok=True)
        link.symlink_to(w / f"devpairs.{ext}")
    print(name, (w / name / "train.labels.bin").stat().st_size, "train rows")
PY
fi
cd "$ROOT/ml/model/py"
for v in ho5 all; do
  # SLOT: how a GPU slot is taken (default gpuslot; "flock /workspace/gpu.slot.N" to queue on one chosen slot)
  ${SLOT:-/workspace/gpuslot} "$PY" train.py --data "$W/$v" --run "$RUNS/ctrl-d1-$v" --arch d1 --layers 4 --width 128 --seed 2 \
    --struct-drop 0.5 --seg-drop 0.3 --pairs "${PAIRS_DIR:-/workspace/shared/devpairs-v2}/pairs.jsonl" > "$RUNS/ctrl-d1-$v.log" 2>&1
  CUDA_VISIBLE_DEVICES= nice -n 10 "$PY" export.py --run "$RUNS/ctrl-d1-$v" --data "$W/$v" > "$RUNS/ctrl-d1-$v.export.log" 2>&1
done
mkdir -p "$PREDS/ctrl-d1"
for s in devpairs:all realdev:all devhard:all heldout:ho5 devhard:ho5; do
  set_=${s%%:*} v=${s#*:}
  name=$set_; [ "$s" = devhard:ho5 ] && name=devhard-held5
  CUDA_VISIBLE_DEVICES= OMP_NUM_THREADS=8 nice -n 10 "$PY" predict.py --onnx "$RUNS/ctrl-d1-$v/pii.onnx" --ids "$B/$set_" \
    --out "$PREDS/ctrl-d1/$name.jsonl" > /dev/null 2>&1
done
echo CTRL DONE
