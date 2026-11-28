#!/usr/bin/env bash
# One queued E6 run: <name> <e6_train args...> (P/ = the prior dir); ho-train unless the name starts F-.
# Fails closed: exits with the trainer's status, and refuses to start without $D/GATES_OK.
set -euo pipefail
name=${1:?run name}; shift
D=${D:-/workspace/d2-e6/data2}
RUNS=${RUNS:-/workspace/d2-e6/runs2}
PRIOR=${PRIOR:-/workspace/d2-e6/prior}
FAMILIES=${FAMILIES:-/workspace/d2-e6/data/template-family.json}
CODE=${CODE:-/workspace/d2-e6/repo2/ml/model/py}
PY=${PY:-/root/d2/venv/bin/python}
GPUSLOT=${GPUSLOT:-/workspace/gpuslot}
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$D/GATES_OK" ] || { echo "$name: no $D/GATES_OK, not starting" >&2; exit 1; }
R=$RUNS/$name
mkdir -p "$R"
args=()
for x in "$@"; do args+=("${x/#P\//$PRIOR/}"); done
C=(--data "$D" --families "$FAMILIES" --epochs 3 --bs 4096 --lr 2e-3 --pair-bs 1024)
case $name in F-*) C+=(--train full-train --indev dev --heldout none);; esac
cd "$CODE"
rc=0
"$GPUSLOT" bash "$HERE/memgo.sh" nice -n 5 "$PY" e6_train.py "${C[@]}" --run "$R" "${args[@]}" > "$R/log.txt" 2>&1 || rc=$?
echo "$name exit=$rc $(date +%H:%M)"
exit $rc
