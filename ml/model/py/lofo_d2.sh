#!/usr/bin/env bash
# Leave-one-family-out for D2 on the pod: for each family F, train on the other families' windows, score F's dev.
# Usage: lofo_d2.sh <run name> [train_d2.py args...]   (data: /workspace/ml-d2/data/lofo/<family>/d2-*)
set -u
cd "$(dirname "$0")"
NAME=$1; shift
PY=/root/ml-d2/venv/bin/python
L=/workspace/ml-d2/data/lofo
FAMS="apps bank chat contacts health notes orders settings shop travel"
for f in $FAMS; do
  tr=""; for o in $FAMS; do [ "$o" = "$f" ] || tr="$tr,$o/d2-train"; done
  run=../runs/$NAME/$f; mkdir -p $run
  flock /workspace/gpu.lock $PY train_d2.py --data $L --run $run --train "${tr#,}" --dev $f/d2-dev \
    --devpairs d2-devpairs "$@" > $run/log.txt 2>&1
  echo "$NAME/$f exit=$?"
done
$PY summ_lofo.py ../runs/$NAME
