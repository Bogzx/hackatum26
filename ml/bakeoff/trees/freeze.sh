#!/usr/bin/env bash
# s100pc at a floor freeze commit: the same training screens, features rebuilt with that commit's core and
# ml/model/js, then the all-data model (the pre-registered one) and its predictions. Run in a copy of the repo on a
# pod where core/, eval/ and ml/model are the freeze commit's.
#   ml/bakeoff/trees/freeze.sh <screens dir: data.sh's shards/ and split.json> <out data dir> <run dir>
# Env: PY, PI, REALNEG, BUNDLE (devpairs and pairs.jsonl), JOBS, THREADS.
set -euo pipefail
SCREENS=$(realpath "${1:?screens}")
OUT=$(realpath -m "${2:?out data}")
RUN=$(realpath -m "${3:?run}")
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
PY=${PY:-/root/tpl-comms/venv/bin/python}
BUNDLE=${BUNDLE:-/workspace/shared/bakeoff}
export PI=${PI:?pi.json} REALNEG=${REALNEG:?value-free train-real screens} PY JOBS=${JOBS:-24}
export PATH=/workspace/node/bin:$PATH
# the columns core's PiiCandidate does not carry, and the name prior
DROP="tree_,geo_,sib_,same_,screen_,hint_,bag_screen,bag_label,cand_pi,node_other_pi,*_pi,*_dy,*_same_parent,*b2_role,*b1_role,*a1_role,*a2_role,*b2_clickable,*b1_clickable,*a1_clickable,*a2_clickable"

mkdir -p "$OUT/shards" "$OUT/pairs"
for f in "$SCREENS"/shards/*.jsonl; do
  case $f in *.meta.jsonl) ;; *) ln -sf "$f" "$OUT/shards/$(basename "$f")" ;; esac
done
cp "$SCREENS/split.json" "$OUT/split.json"
cp "$BUNDLE/devpairs.screens.jsonl" "$OUT/pairs/screens.jsonl"
PAIRS_DIR="$OUT/pairs" nice -n 10 "$HERE/data.sh" features "$OUT"

mkdir -p "$RUN"
(cd "$HERE" && nice -n 10 "$PY" gbdt.py --data "$OUT" --run "$RUN" --threads "${THREADS:-24}" --leaves 15 \
  --rounds 900 --lr 0.2 --max-cat 4 --max-kb 100 --drop "$DROP" --seed 0 --pairs "$BUNDLE/pairs.jsonl" \
  --realdev-nodes "$ROOT/eval/realdev/nodes.jsonl" > "$RUN/log.txt" 2>&1)
tail -n 1 "$RUN/log.txt"
sha256sum "$RUN/model.bfgb"
echo FREEZE DONE
