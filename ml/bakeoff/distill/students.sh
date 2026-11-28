#!/usr/bin/env bash
# students.sh <prep dir> <arm:size:seed:tag[:extra flags]>...   one student run after another (run it under
# /workspace/gpuslot). A tag starting "full" trains on every family (run dir all-...); any other leaves the
# bake-off's five held-out families out (ho-...). A run with metrics.json is skipped.
# Env: T (work dir: runs/ go there), DATA, BUNDLE, PY.
set -u
PREP=${1:?prep dir}
shift
T=${T:-/workspace/tpl-travel}
DATA=${DATA:-/workspace/ml-model/data-v14}
BUNDLE=${BUNDLE:-/workspace/shared/bakeoff}
PY=${PY:-/root/ml-model/venv/bin/python}
cd "$(dirname "$0")" || exit 1
for spec in "$@"; do
  IFS=: read -r arm size seed tag extra <<< "$spec"
  case $tag in
    full*) pre=all; excl="" ;;
    *) pre=ho; excl="--exclude comms,media,orders,travel,wallet" ;;
  esac
  run=$T/runs/$pre-$tag-$size-s$seed
  [ -f "$run/metrics.json" ] && continue
  mkdir -p "$run"
  # $excl and $extra are lists of flags
  # shellcheck disable=SC2086
  "$PY" -u train_student.py --data "$DATA" --prep "$PREP" --bundle "$BUNDLE" --run "$run" --arm "$arm" \
    --size "$size" --seed "$seed" $excl $extra > "$run/log.txt" 2>&1
  echo "$tag-$size-s$seed exit=$? $(date -u +%H:%M)"
  tail -1 "$run/log.txt"
done
