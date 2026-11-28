#!/usr/bin/env bash
# R2 training data on a GPU pod's CPU cores, sharded. Run from a copy of the repo on the pod (core, eval, ml/model).
#   ml/model/pod-data.sh screens <out dir>   generate train/dev screens, drop overlaps, run the three gates
#   ml/model/pod-data.sh encode <out dir>    ids at this copy's core (control labels left out), real negatives x30
# Screens do not depend on the floor, so `screens` runs before a freeze and `encode` after it.
# Recipe: 300k train steps in 32 shards (seeds 101-132), 30k dev steps in 8 shards (seeds 201-208, --allow-unseen),
# split seed 1234; every shard then gets flat UiTest-lookup variants (py/lookup.py, rate $LOOKUP_RATE, sheet rate
# 0.5, seed = shard) for the Mate's reader, then the clock-time rule (py/relabel.py) and a simulated
# name memory (py/memory.py); train negatives kept at 0.6 (seed = shard); real negatives =
# out/realneg.jsonl (value-free stock screens) repeated 30 times.
set -euo pipefail
STAGE=${1:?screens or encode}
OUT=$(realpath -m "${2:?out dir}")
HERE=$(cd "$(dirname "$0")" && pwd)
PY=${PY:-/root/ml-model/venv/bin/python}
JOBS=${JOBS:-48}
TRAIN_SHARDS=32
DEV_SHARDS=8
TRAIN_STEPS=300000
DEV_STEPS=30000
REPEAT_REAL=30
LOOKUP_RATE=${LOOKUP_RATE:-0.3}
export PATH=/workspace/node/bin:$PATH
mkdir -p "$OUT/shards"

screens() {
  local ts=$((TRAIN_STEPS / TRAIN_SHARDS)) ds=$((DEV_STEPS / DEV_SHARDS))
  {
    for k in $(seq 0 $((TRAIN_SHARDS - 1))); do
      echo "--out $OUT/shards/train-$k.raw.jsonl --n $ts --start $((k * ts)) --seed $((101 + k))"
    done
    for k in $(seq 0 $((DEV_SHARDS - 1))); do
      echo "--out $OUT/shards/dev-$k.raw.jsonl --n $ds --start $((k * ds)) --seed $((201 + k)) --allow-unseen"
    done
  } | xargs -P "$JOBS" -L 1 nice -n 10 "$PY" "$HERE/py/gen.py" --split-seed 1234
  # xargs appends "<shard prefix> <seed>": $0 = python, $1 = rate, $2 = prefix, $3 = seed.
  (cd "$HERE/py" && ls "$OUT"/shards/*.raw.jsonl | sed 's/\.raw\.jsonl$//' | awk '{print $0, NR}' |
    xargs -P "$JOBS" -L 1 sh -c 'nice -n 10 "$0" lookup.py --in "$2.raw.jsonl" --out "$2.lk.jsonl" --rate "$1" \
      --sheet-rate 0.5 --seed "$3" > /dev/null && mv "$2.lk.jsonl" "$2.raw.jsonl"' "$PY" "$LOOKUP_RATE")
  # One labelling rule for every family: a clock time is not personal (py/relabel.py, mirrors core's TIME).
  (cd "$HERE/py" && ls "$OUT"/shards/*.raw.jsonl | sed 's/\.raw\.jsonl$//' |
    xargs -P "$JOBS" -I{} sh -c "nice -n 10 '$PY' relabel.py --in {}.raw.jsonl --out {}.rl.jsonl > /dev/null && mv {}.rl.jsonl {}.raw.jsonl")
  # Simulated name memory per screen (py/memory.py; seed = shard): used only by an encoder that reads it (m:name).
  (cd "$HERE/py" && ls "$OUT"/shards/*.raw.jsonl | sed 's/\.raw\.jsonl$//' | awk '{print $0, NR}' |
    xargs -P "$JOBS" -L 1 sh -c 'nice -n 10 "$0" memory.py --in "$1.raw.jsonl" --out "$1.mem.jsonl" --seed "$2" \
      > /dev/null && mv "$1.mem.jsonl" "$1.raw.jsonl"' "$PY")
  cp "$OUT/shards/train-0.raw.jsonl.split.json" "$OUT/split.json"
  for f in "$OUT"/shards/*.raw.jsonl.split.json; do cmp -s "$f" "$OUT/split.json" || { echo "split differs: $f"; exit 1; }; done
  (cd "$HERE/js" && ls "$OUT"/shards/*.raw.jsonl | sed 's/\.raw\.jsonl$//' |
    xargs -P "$JOBS" -I{} nice -n 10 npx tsx src/drop-overlap-cli.ts {}.raw.jsonl {}.jsonl) > "$OUT/drop-overlap.log"
  rm -f "$OUT"/shards/*.raw.jsonl
  grep -o 'dropped [0-9]*' "$OUT/drop-overlap.log" | awk '{s += $2} END {print "dropped", s, "screens"}'
  mkdir -p "$OUT/chunks"
  for f in "$OUT"/shards/*.jsonl; do
    split -l 5000 -d -a 3 --additional-suffix=.jsonl "$f" "$OUT/chunks/$(basename "$f" .jsonl)-"
  done
  cp "$HERE/out/realneg.jsonl" "$OUT/chunks/realneg.jsonl"
  for g in testset pairs realdev; do
    local args=("testset:overlap" "--")
    [ "$g" = pairs ] && args=("pairs:overlap" "--")
    [ "$g" = realdev ] && args=("testset:overlap" "--" "--dir" "realdev")
    local bad
    bad=$( (cd "$HERE/../../eval" && ls "$OUT"/chunks/*.jsonl |
      xargs -P "$JOBS" -I{} sh -c "npm run -s ${args[*]} {} > /dev/null 2>&1 || echo {}") | wc -l)
    echo "gate $g: $(ls "$OUT"/chunks/*.jsonl | wc -l) files, $bad failing"
    [ "$bad" -eq 0 ] || exit 1
  done
  echo SCREENS DONE
}

encode() {
  (cd "$HERE/js" && {
    for k in $(seq 0 $((TRAIN_SHARDS - 1))); do echo "$OUT/shards/train-$k.jsonl $OUT/shards/train-$k --keep-neg 0.6 --seed $k"; done
    for k in $(seq 0 $((DEV_SHARDS - 1))); do echo "$OUT/shards/dev-$k.jsonl $OUT/shards/dev-$k"; done
    echo "$HERE/out/realneg.jsonl $OUT/realneg"
    echo "$HERE/out/devpairs-v2/screens.jsonl $OUT/devpairs"
    echo "$HERE/../../eval/realdev/screens.jsonl $OUT/realdev"
  } | xargs -P "$JOBS" -L 1 nice -n 10 npx tsx src/ids-cli.ts) > "$OUT/encode.log"
  for split in train dev; do
    local n=$TRAIN_SHARDS
    [ "$split" = dev ] && n=$DEV_SHARDS
    for ext in ids.bin labels.bin meta.jsonl; do
      : > "$OUT/$split.$ext"
      for k in $(seq 0 $((n - 1))); do cat "$OUT/shards/$split-$k.$ext" >> "$OUT/$split.$ext"; done
    done
  done
  "$PY" "$HERE/py/lofo.py" --data "$OUT" train dev realneg
  for ext in ids.bin labels.bin family.bin; do
    for _ in $(seq "$REPEAT_REAL"); do cat "$OUT/realneg.$ext" >> "$OUT/train.$ext"; done
  done
  (cd "$OUT" && sha256sum train.ids.bin dev.ids.bin devpairs.ids.bin realdev.ids.bin > SHA256SUMS)
  echo "train rows $(($(stat -c %s "$OUT/train.ids.bin") / 256)), labels $(stat -c %s "$OUT/train.labels.bin")"
  echo ENCODE DONE
}

"$STAGE"
