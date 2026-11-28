#!/usr/bin/env bash
# "With context" rows: GLiNER-PII (edge, large) and GLiNER2 with the field label + neighbours prepended,
# and the LLM judge in all three modes. RUNS="<system>:<context> ..." overrides the list (the pairs set
# runs the full list in ml/README.md). Each run takes a GPU slot (/workspace/gpuslot) on its own.
#   cd /workspace/ml-base/code/ml && baselines/run_context.sh [testset dir] [out dir]
set -uo pipefail
cd "$(dirname "$0")/.."
testset="${1:-/workspace/shared/testset}"
out="${2:-/workspace/ml-base/preds}"
py="${PY:-/root/ml-base/venv/bin/python}"
gpu="${GPU_RUN-/workspace/gpuslot}"  # GPU_RUN= (empty) when the caller holds one slot for the batch
export HF_HOME="${HF_HOME:-/workspace/ml-base/hf}"
runs="${RUNS:-gliner-edge:label gliner-large:label gliner2:label llm-judge:label llm-judge:screen llm-judge:span}"
for item in $runs; do
  sys="${item%%:*}" ctx="${item##*:}"
  $gpu "$py" -m baselines.run --system "$sys" --context "$ctx" --device cuda \
    --testset "$testset" --out "$out" || echo "FAILED $sys $ctx"
done
echo ALL DONE
