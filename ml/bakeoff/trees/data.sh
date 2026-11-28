#!/usr/bin/env bash
# The tree reviewer's data on a pod's cores. Run inside a copy of the repo on the pod: ml/ and eval/ from main,
# core/ at the ML lane's pin (git archive f1b50e2 core).
#   ml/bakeoff/trees/data.sh screens  <out>   gen.py train/dev shards (ml-model's seeds) + lookup.py flat variants,
#                                             overlap filter, the three gates
#   ml/bakeoff/trees/data.sh features <out>   feature matrices (train negatives kept at KEEP_NEG), dev pairs,
#                                             realdev, real stock negatives
# Env: PY, PI (pi.json), REALNEG (value-free train-real screens), PAIRS_DIR (devpairs-v2), JOBS, TRAIN_STEPS.
set -euo pipefail
STAGE=${1:?screens or features}
OUT=$(realpath -m "${2:?out dir}")
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
PY=${PY:-/root/tpl-comms/venv/bin/python}
JOBS=${JOBS:-40}
TRAIN_STEPS=${TRAIN_STEPS:-300000}
DEV_STEPS=${DEV_STEPS:-30000}
KEEP_NEG=${KEEP_NEG:-0.6}
PI=${PI:-/workspace/shared/prior/pi.json}
REALNEG=${REALNEG:-/workspace/ml-model/repo-v13/ml/model/out/realneg.jsonl}
PAIRS_DIR=${PAIRS_DIR:-/workspace/shared/devpairs-v2}
TSX="$ROOT/ml/model/js/node_modules/.bin/tsx"
export PATH=/workspace/node/bin:$PATH
mkdir -p "$OUT/shards"

screens() {
  local ts=$((TRAIN_STEPS / 32)) ds=$((DEV_STEPS / 8))
  {
    for k in $(seq 0 31); do
      echo "--out $OUT/shards/train-$k.gen.jsonl --n $ts --start $((k * ts)) --seed $((101 + k))"
    done
    for k in $(seq 0 7); do
      echo "--out $OUT/shards/dev-$k.gen.jsonl --n $ds --start $((k * ds)) --seed $((201 + k)) --allow-unseen"
    done
  } | xargs -P "$JOBS" -L 1 nice -n 10 "$PY" "$ROOT/ml/model/py/gen.py" --split-seed 1234
  cp "$OUT/shards/train-0.gen.jsonl.split.json" "$OUT/split.json"
  local f
  ls "$OUT"/shards/*.gen.jsonl | sed 's/\.gen\.jsonl$//' |
    xargs -P "$JOBS" -I{} sh -c 'n=${1##*-}; nice -n 10 "$0" "$2" --in "$1.gen.jsonl" --out "$1.raw.jsonl" --rate 0.3 --seed "$n" > /dev/null' \
      "$PY" {} "$ROOT/ml/model/py/lookup.py"
  (cd "$ROOT/ml/model/js" && ls "$OUT"/shards/*.raw.jsonl | sed 's/\.raw\.jsonl$//' |
    xargs -P "$JOBS" -I{} nice -n 10 "$TSX" src/drop-overlap-cli.ts {}.raw.jsonl {}.jsonl) > "$OUT/drop-overlap.log"
  for f in "$OUT"/shards/*.gen.jsonl "$OUT"/shards/*.raw.jsonl; do rm -f -- "$f"; done
  grep -o 'dropped [0-9]*' "$OUT/drop-overlap.log" | awk '{s += $2} END {print "dropped", s, "screens"}'
  mkdir -p "$OUT/chunks"
  for f in "$OUT"/shards/*.jsonl; do
    split -l 5000 -d -a 3 --additional-suffix=.jsonl "$f" "$OUT/chunks/$(basename "$f" .jsonl)-"
  done
  cp "$REALNEG" "$OUT/chunks/realneg.jsonl"
  local g bad
  for g in testset pairs realdev; do
    local args="testset:overlap --"
    [ "$g" = pairs ] && args="pairs:overlap --"
    [ "$g" = realdev ] && args="testset:overlap -- --dir realdev"
    bad=$( (cd "$ROOT/eval" && ls "$OUT"/chunks/*.jsonl |
      xargs -P "$JOBS" -I{} sh -c "npm run -s $args {} > /dev/null 2>&1 || echo {}") | wc -l)
    echo "gate $g: $(ls "$OUT"/chunks/*.jsonl | wc -l) files, $bad failing"
    [ "$bad" -eq 0 ] || exit 1
  done
  echo SCREENS DONE
}

features() {
  {
    for k in $(seq 0 31); do echo "$OUT/shards/train-$k.jsonl $OUT/shards/train-$k $PI --keep-neg $KEEP_NEG --seed $k"; done
    for k in $(seq 0 7); do echo "$OUT/shards/dev-$k.jsonl $OUT/shards/dev-$k $PI"; done
    echo "$REALNEG $OUT/realneg $PI"
    echo "$PAIRS_DIR/screens.jsonl $OUT/devpairs $PI"
    echo "$ROOT/eval/realdev/screens.jsonl $OUT/realdev $PI"
  } | xargs -P "$JOBS" -L 1 nice -n 10 "$TSX" "$HERE/features.ts" > "$OUT/features.log"
  local split ext k n
  for split in train dev; do
    n=31
    [ "$split" = dev ] && n=7
    for ext in x.bin labels.bin meta.jsonl; do
      : > "$OUT/$split.$ext"
      for k in $(seq 0 $n); do cat "$OUT/shards/$split-$k.$ext" >> "$OUT/$split.$ext"; done
    done
  done
  cp "$OUT/devpairs.features.json" "$OUT/features.json"
  (cd "$OUT" && sha256sum train.x.bin dev.x.bin devpairs.x.bin realdev.x.bin > SHA256SUMS)
  cat "$OUT/features.log" | tail -3
  wc -l "$OUT"/{train,dev,realneg,devpairs,realdev}.meta.jsonl
  echo FEATURES DONE
}

"$STAGE"
