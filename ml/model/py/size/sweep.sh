#!/usr/bin/env bash
# The retrained points of the size sweep: each one twice, on all families (<name>) and with the five held-out
# families left out (<name>.ho). Resumable: a run with a config.json is skipped.
# Usage (on a pod): PY=<python> [JOBS=2] [GPU="/workspace/gpuslot"] [ONLY="s32 s64"] [DEADLINE=<unix time>]
#                   bash sweep.sh <work dir>
# On a busy pod a run per slot starves; the whole list can hold one slot instead:
#   /workspace/gpuslot env PY=<python> JOBS=1 GPU= ONLY="..." bash sweep.sh <work dir>
# ONLY picks points by name (default all). After DEADLINE no further run starts. With NEED_FREE_MB a run waits until
# the card has that much memory free (a slot does not promise memory: other jobs differ a lot in size).
# <work dir> holds data/ (mkdata.py) and teachers/v11r-d1-4x128-sd-s0 (ml-model's D1, seed 0).
set -u
W=${1:?work dir}
PY=${PY:?python with torch}
JOBS=${JOBS:-2}
GPU=${GPU-/workspace/gpuslot}
export HELD=comms,media,orders,travel,wallet W PY GPU
export ONLY=${ONLY:-} DEADLINE=${DEADLINE:-} NEED_FREE_MB=${NEED_FREE_MB:-}
cd "$(dirname "$0")"

one() { # one <name> <full|ho> <student.py args...>
  local name=$1 split=$2 run args=()
  shift 2
  run=$W/runs/$name
  [ "$split" = ho ] && run=$run.ho && args+=(--holdout "$HELD")
  [ -f "$run/config.json" ] && return 0
  [ -n "$ONLY" ] && [ "$name" != d1 ] && [[ " $ONLY " != *" $name "* ]] && return 0
  while [ -n "$NEED_FREE_MB" ] &&
    [ "$(nvidia-smi --query-gpu=memory.free --format=csv,noheader,nounits)" -lt "$NEED_FREE_MB" ]; do
    sleep 30
  done
  [ -n "$DEADLINE" ] && [ "$(date +%s)" -ge "$DEADLINE" ] && { echo "$name $split not started: deadline"; return 0; }
  local a
  for a in "$@"; do
    case $a in
      TEACHER) [ "$split" = ho ] && a=$W/runs/d1.ho || a=$W/teachers/v11r-d1-4x128-sd-s0 ;;
      SELF:*) a=$W/runs/${a#SELF:}; [ "$split" = ho ] && a=$a.ho ;;
    esac
    args+=("$a")
  done
  mkdir -p "$run"
  $GPU "$PY" student.py --data "$W/data" --run "$run" "${args[@]}" > "$run/log.txt" 2>&1
  echo "$name $split exit=$?"
}
export -f one

D1="--vocab 8192 --emb 128 --width 128 --layers 4 --heads 4 --lr 5e-4"
# The held-out teacher every held-out student distils from: D1's own recipe without the five families.
one d1 ho $D1

queue() { # queue <names and args, one point per line> : both splits of every point, JOBS at a time
  while read -r name rest; do
    [ -n "$name" ] && printf '%s full %s\n%s ho %s\n' "$name" "$rest" "$name" "$rest"
  done | xargs -P "$JOBS" -L 1 bash -c 'one "$@"' _
}

S="--teacher TEACHER"
queue <<POINTS
s64 --vocab 4096 --emb 32 --width 64 --layers 2 --heads 4 $S
s32 --vocab 4096 --emb 32 --width 32 --layers 2 --heads 4 $S
s32-nokd --vocab 4096 --emb 32 --width 32 --layers 2 --heads 4
s32l1 --vocab 4096 --emb 16 --width 32 --layers 1 --heads 4 $S
s32v1k --vocab 1024 --emb 16 --width 32 --layers 1 --heads 4 $S
s16v1k --vocab 1024 --emb 16 --width 16 --layers 1 --heads 2 $S
POINTS
# quantization-aware runs start from their float run, so they come after it
queue <<POINTS
s32-t --vocab 4096 --emb 32 --width 32 --layers 2 --heads 4 $S --init SELF:s32 --qat t --epochs 1 --lr 5e-4
s64-t --vocab 4096 --emb 32 --width 64 --layers 2 --heads 4 $S --init SELF:s64 --qat t --epochs 1 --lr 5e-4
s32-q4 --vocab 4096 --emb 32 --width 32 --layers 2 --heads 4 $S --init SELF:s32 --qat q4 --epochs 1 --lr 5e-4
POINTS
queue <<POINTS
v1024 --vocab 1024 --emb 128 --width 128 --layers 4 --heads 4 --lr 5e-4 $S
e16 --vocab 8192 --emb 16 --width 128 --layers 4 --heads 4 --lr 5e-4 $S
v4096 --vocab 4096 --emb 128 --width 128 --layers 4 --heads 4 --lr 5e-4 $S
e32 --vocab 8192 --emb 32 --width 128 --layers 4 --heads 4 --lr 5e-4 $S
p90 $D1 $S --init TEACHER --sparsity 0.9 --epochs 1 --lr 2e-4
p75 $D1 $S --init TEACHER --sparsity 0.75 --epochs 1 --lr 2e-4
p50 $D1 $S --init TEACHER --sparsity 0.5 --epochs 1 --lr 2e-4
d1-t $D1 $S --init TEACHER --qat t --epochs 1 --lr 2e-4
d1-q4 $D1 $S --init TEACHER --qat q4 --epochs 1 --lr 2e-4
POINTS
# two more seeds of the smallest students, with and without the teacher: how much of a difference is the seed
S32="--vocab 4096 --emb 32 --width 32 --layers 2 --heads 4"
queue <<POINTS
s32-nokd-s1 $S32 --seed 1
s32-nokd-s2 $S32 --seed 2
s32-s1 $S32 $S --seed 1
s32-s2 $S32 $S --seed 2
POINTS
echo SWEEP DONE
