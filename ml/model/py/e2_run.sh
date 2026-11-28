#!/usr/bin/env bash
# E2 grid on the pod: for each (seed, k) build the subset (CPU), train D1 and A1 under the GPU lock, evaluate (CPU).
# Order puts the cut-down grid first (k = 1, 4, 12g x seeds 0, 1), then seed 2, then k = 2, 8, 12.
# Re-running skips runs that already have an eval file. Each subset's two trainings hold one /workspace/gpuslot slot;
# $LANES subsets run at once (default 2).
# Usage: e2_run.sh <pool dir> <work dir>   e.g. e2_run.sh /workspace/ml-model/data-v10r /workspace/ml-d2/e2
set -u
cd "$(dirname "$0")"
SRC=$1; W=$2
PY=${PY:-/root/ml-d2/venv/bin/python}
SUB=${SUB:-/root/ml-d2/e2-subsets}
LANES=${LANES:-2}
PAIRS=${PAIRS:-/workspace/shared/devpairs-v2/pairs.jsonl}
mkdir -p $W/runs $W/eval $SUB
D1ARGS="--arch d1 --layers 4 --width 128 --epochs 6 --struct-drop 0.5 --seg-drop 0.3"
A1ARGS="--arch d1 --layers 4 --width 128 --epochs 6 --ablate structure"
one() {
  seed=$1; k=$2; d=$SUB/k$k-s$seed
  [ -f $d/subset.json ] || nice -n 10 $PY e2_data.py --src $SRC --out $d --k $k --seed $seed > /dev/null
  todo=""
  for arch in d1 a1; do [ -f $W/eval/k$k-s$seed-$arch.json ] || todo="$todo $arch"; done
  [ -z "$todo" ] && return
  # Both trainings of one subset under one slot hold, so the grid needs half the slot waits.
  cmd=""
  for arch in $todo; do
    run=$W/runs/k$k-s$seed-$arch; mkdir -p $run
    args=$D1ARGS; [ $arch = a1 ] && args=$A1ARGS
    cmd="$cmd $PY train.py --data $d --run $run --seed $seed --pairs $PAIRS $args > $run/log.txt 2>&1;"
  done
  /workspace/gpuslot bash -c "$cmd"
  for arch in $todo; do
    name=k$k-s$seed-$arch; run=$W/runs/$name
    CUDA_VISIBLE_DEVICES= nice -n 10 $PY e2_eval.py --run $run --data $d --realdev $W/realdev-candidates.jsonl \
      --nodes $W/realdev-nodes.jsonl --out $W/eval/$name.json --pred $W/eval/$name.realdev-pred.jsonl > /dev/null 2>> $run/log.txt
    echo "$name exit=$? $(date +%H:%M)"
  done
}
export -f one
export W SRC PY SUB D1ARGS A1ARGS PAIRS
grid() { xargs -P "$LANES" -L 1 bash -c 'one $0 $1'; }
if [ -n "${JOBS:-}" ]; then   # e.g. JOBS="0 2,1 2,2 2": only these "<seed> <k>" subsets (to split the grid over pods)
  tr ',' '\n' <<< "$JOBS" | grid
  echo "JOBS DONE"
  exit 0
fi
for seed in 0 1; do for k in 1 4 12g; do echo "$seed $k"; done; done | grid
echo "CUT GRID DONE"
{ for k in 1 4 12g; do echo "2 $k"; done; for seed in 0 1 2; do for k in 2 8 12; do echo "$seed $k"; done; done; } | grid
echo "E2 DONE"
