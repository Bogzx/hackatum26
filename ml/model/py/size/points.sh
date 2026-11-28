#!/usr/bin/env bash
# Measure every Pareto point whose runs exist (resumable: a point with a json is skipped).
# Usage (on a pod): PY=<python> [GPU=/workspace/gpuslot] bash points.sh <work dir>
set -u
W=${1:?work dir}
PY=${PY:?python with torch}
GPU=${GPU-/workspace/gpuslot}
cd "$(dirname "$0")"
D1=$W/teachers/v11r-d1-4x128-sd-s0

point() { # point <name> <full run> <ho run> <scheme>
  [ -f "$W/points/$1.json" ] && return 0
  [ -f "$2/config.json" ] && [ -f "$3/config.json" ] || return 0
  $GPU "$PY" point.py --name "$1" --run "$2" --ho "$3" --scheme "$4" --data "$W/data" \
    --pairs "$W/devpairs-v2/pairs.jsonl" --realdev "$W/realdev" --nodes "$W/realdev-nodes.jsonl" \
    --out "$W/points" > "$W/points/$1.log" 2>&1 || echo "$1 FAILED (see points/$1.log)"
}

# D1 (today's model), post-training quantization only
for s in fp32 fp16 q8 q4+q8 q4 t+q8 t; do point "d1.$s" "$D1" "$W/runs/d1.ho" "$s"; done
# retrained shapes, each stored fp16, int8 and (post-training) int4
for r in v4096 v1024 e32 e16 s64 s32 s32-nokd s32l1 s32v1k s16v1k s32-s1 s32-s2 s32-nokd-s1 s32-nokd-s2; do
  for s in fp16 q8 q4+q8 q4; do point "$r.$s" "$W/runs/$r" "$W/runs/$r.ho" "$s"; done
done
# pruned: sparse file
for r in p50 p75 p90; do for s in s8 s16; do point "$r.$s" "$W/runs/$r" "$W/runs/$r.ho" "$s"; done; done
# quantization-aware runs, stored as they were trained
for r in d1-t s32-t s64-t; do point "$r.qat" "$W/runs/$r" "$W/runs/$r.ho" t; done
for r in d1-q4 s32-q4; do point "$r.qat" "$W/runs/$r" "$W/runs/$r.ho" q4; done
echo POINTS DONE
