#!/usr/bin/env bash
# "With context" rows for the contextual hard set and the frozen set: GLiNER-PII (edge, large) and
# GLiNER2 with the field label + neighbours prepended, and the LLM judge in all three modes.
#   cd /workspace/ml-base/code/ml && baselines/run_context.sh [testset dir] [out dir]
set -uo pipefail
cd "$(dirname "$0")/.."
testset="${1:-/workspace/shared/testset}"
out="${2:-/workspace/ml-base/preds}"
py="${PY:-/root/ml-base/venv/bin/python}"
export HF_HOME="${HF_HOME:-/workspace/ml-base/hf}"
run() {
  flock /workspace/gpu.lock "$py" -m baselines.run --system "$1" --context "$2" --device cuda \
    --testset "$testset" --out "$out" || echo "FAILED $1 $2"
}
for sys in gliner-edge gliner-large gliner2; do run "$sys" label; done
for ctx in label screen span; do run llm-judge "$ctx"; done
echo ALL DONE
