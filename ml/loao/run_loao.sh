#!/usr/bin/env bash
# Leave-one-app-out grid on a pod: per seed, the all-apps model and one model per fold (no-<family>: without the
# family and without the app's train-real screens), each scored on realdev. ml-model's R2 recipe (D1 4x128,
# structure dropout 0.5, segment dropout 0.3, 3 epochs). Every training holds a /workspace/gpuslot slot; at most
# $LANES run at once from this script. Re-running skips runs that already have realdev-cands.json (and the training of
# runs that have model.pt).
# FOLDS="all no-oh_system" limits the folds (default: every fold in folds.json).
# Usage: run_loao.sh <data dir from build.py> <runs dir> <pairs.jsonl> <seeds, e.g. "0 1 2">
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
DATA=$(realpath "$1"); RUNS=$(realpath -m "$2"); PAIRS=$(realpath "$3"); SEEDS=$4
PY=${PY:-python}
LANES=${LANES:-2}
ARGS="--arch d1 --layers 4 --width 128 --epochs 3 --struct-drop 0.5 --seg-drop 0.3"
mkdir -p "$RUNS"
one() {
  fold=$1; seed=$2; run=$RUNS/$fold-s$seed
  [ -f "$run/realdev-cands.json" ] && return 0
  mkdir -p "$run"
  held=$($PY -c "import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]]['holdout_family'])" "$DATA/folds.json" "$fold")
  extra=""; [ -n "$held" ] && extra="--holdout-family $held"
  [ -f "$run/model.pt" ] || (cd "$HERE/../model/py" && /workspace/gpuslot $PY train.py --data "$DATA/$fold" --run "$run" --seed "$seed" \
     --pairs "$PAIRS" $ARGS $extra > "$run/log.txt" 2>&1) &&
  nice -n 10 $PY "$HERE/score_run.py" --run "$run" --cands "$DATA/realdev-candidates.jsonl" \
     --nodes "$DATA/realdev-nodes.jsonl" >> "$run/log.txt" 2>&1
  echo "$fold-s$seed exit=$? $(date +%H:%M)"
}
export -f one
export RUNS DATA PAIRS PY ARGS HERE
folds=${FOLDS:-$($PY -c "import json,sys; print(' '.join(json.load(open(sys.argv[1]))))" "$DATA/folds.json")}
for seed in $SEEDS; do for f in $folds; do echo "$f $seed"; done; done | xargs -P "$LANES" -L 1 bash -c 'one $0 $1'
echo "LOAO DONE"
