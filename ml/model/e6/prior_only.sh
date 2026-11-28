#!/usr/bin/env bash
# Prior-only rows (no context net, CPU): logit = pi(w). Refuses to start without $D/GATES_OK; exits 1 if any failed.
set -euo pipefail
D=${D:-/workspace/d2-e6/data2}
RUNS=${RUNS:-/workspace/d2-e6/runs2}
P=${PRIOR:-/workspace/d2-e6/prior}
FAMILIES=${FAMILIES:-/workspace/d2-e6/data/template-family.json}
PY=${PY:-/root/d2/venv/bin/python}
[ -f "$D/GATES_OK" ] || { echo "no $D/GATES_OK, not starting" >&2; exit 1; }
cd "${CODE:-/workspace/d2-e6/repo2/ml/model/py}"
pids=()
for v in v1:pi-v1.json v2:pi-v2.json v2n:pi-v2-name.json v2c:pi-v2.components.json; do
  R=$RUNS/prior-${v%%:*}; mkdir -p "$R"
  CUDA_VISIBLE_DEVICES= nice -n 10 "$PY" e6_train.py --data "$D" --families "$FAMILIES" --run "$R" \
    --prior "$P/${v#*:}" --prior-only > "$R/log.txt" 2>&1 &
  pids+=($!)
done
rc=0
for p in "${pids[@]}"; do wait "$p" || rc=1; done
[ $rc -eq 0 ] || { echo "a prior-only run failed" >&2; exit 1; }
echo PRIOR DONE
