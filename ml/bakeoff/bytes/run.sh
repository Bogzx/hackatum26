#!/usr/bin/env bash
# run.sh <name> [bx.py train args...]: one BX run on a pod under /workspace/bakeoff-bytes, holding a GPU slot.
set -euo pipefail
N=${1:?name}; shift
cd /workspace/bakeoff-bytes
PY=${PY:-/root/d2/venv/bin/python}
[ -f "runs/$N.log" ] && mv "runs/$N.log" "runs/$N.log.$(date +%H%M%S)"
exec /workspace/gpuslot nice -n 10 "$PY" repo/ml/bakeoff/bytes/bx.py train --prep "${PREP:-prep}" --run "runs/$N" \
  --pairs shared/devpairs-v2/pairs.jsonl --realdev-nodes shared/realdev/nodes.jsonl "$@" > "runs/$N.log" 2>&1
