#!/usr/bin/env bash
# Every baseline x context on the frozen test set (each GPU run takes one of the pod's GPU slots, /workspace/gpuslot), then CPU
# (1 thread) timing on the first 10 screens. Writes <out>/<name>.jsonl + <name>.meta.json for
# `npm run testset:board -- <out>`.
#   cd /workspace/ml-base/code/ml && baselines/run_all.sh [testset dir] [out dir]
set -uo pipefail
cd "$(dirname "$0")/.."
testset="${1:-/workspace/shared/testset}"
out="${2:-/workspace/ml-base/preds}"
py="${PY:-/root/ml-base/venv/bin/python}"
gpu="${GPU_RUN-/workspace/gpuslot}"  # GPU_RUN= (empty) when the caller holds one slot for the batch
export HF_HOME="${HF_HOME:-/workspace/ml-base/hf}"
systems="${SYSTEMS:-distilbert-ner gliner-edge gliner-large gliner2 newmean-nano newmean-large presidio spacy-trf privacyguard}"
cpu_systems="${CPU_SYSTEMS-$systems}"  # CPU_SYSTEMS= (empty) skips the CPU timing runs
for sys in $systems; do
  for ctx in screen span; do
    $gpu "$py" -m baselines.run --system "$sys" --context "$ctx" --device cuda \
      --testset "$testset" --out "$out" || echo "FAILED $sys $ctx cuda"
  done
done
for sys in $cpu_systems; do
  nice -n 10 "$py" -m baselines.run --system "$sys" --context screen --device cpu --limit 10 \
    --testset "$testset" --out "$out/cpu1t" || echo "FAILED $sys screen cpu"
done
echo ALL DONE
