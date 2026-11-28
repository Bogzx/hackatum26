#!/usr/bin/env bash
# The prediction files of one config (grid.sh's runs <runs>/<name>-{all,held5,no-<app>}) on the bake-off bundle,
# through the product path (predict.ts): devpairs, realdev and devhard from the all-data model, the five held-out families
# from the held5 model, and realdev leave-one-app-out. Run in the repo copy on the pod.
#   ml/bakeoff/trees/preds.sh <runs dir> <name> <out dir>
set -euo pipefail
R=${1:?runs dir}
N=${2:?config name}
OUT=$(realpath -m "${3:?out dir}")
HERE=$(cd "$(dirname "$0")" && pwd)
B=${BAKEOFF_BUNDLE:-/workspace/shared/bakeoff}
PI=${PI:-/workspace/shared/prior/pi.json}
PY=${PY:-/root/tpl-comms/venv/bin/python}
export PATH=/workspace/node/bin:$PATH
mkdir -p "$OUT"
pred() { "$HERE/../../model/js/node_modules/.bin/tsx" "$HERE/predict.ts" "$B/$1.screens.jsonl" "$R/$2/model.bfgb" "$PI" --repeat 1 --out "$3" > /dev/null; }
pred devpairs "$N-all" "$OUT/devpairs.jsonl"
pred realdev "$N-all" "$OUT/realdev.jsonl"
pred heldout "$N-held5" "$OUT/heldout.jsonl"
pred devhard "$N-all" "$OUT/devhard.jsonl"
if [ -d "$R/$N-no-store" ]; then # leave-one-app-out, once grid.sh has trained the four folds
  folds=()
  for f in store:org.oniroproject.oniro_appstore settings:com.ohos.settings files:com.ohos.filemanager contacts:com.ohos.contacts; do
    pred realdev "$N-no-${f%%:*}" "$OUT/realdev-no-${f%%:*}.jsonl"
    folds+=(--fold "${f#*:}=$OUT/realdev-no-${f%%:*}.jsonl")
  done
  "$PY" "$HERE/loao_pred.py" --screens "$B/realdev.screens.jsonl" --all "$OUT/realdev.jsonl" "${folds[@]}" --out "$OUT/realdev-loao.jsonl"
fi
echo "PREDS $N DONE"
