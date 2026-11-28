#!/usr/bin/env bash
# encode.sh <repo copy> <out dir>: data-v13's screens (floor-independent) re-encoded at the copy's core, for BX.
# Runs ids-cli.ts and keys-cli.ts with pod-data.sh's arguments on every shard, then lays out
#   <out>/data: train/dev/devpairs/realdev/realneg .ids.bin .labels.bin .meta.jsonl (train + realneg x30, as
#               pod-data.sh), split.json; devhard.*
#   <out>/keys: the matching <shard>.keys.jsonl files, as `bx.py prep --keys` reads them.
# Then: bx.py prep --keys <out>/keys --v13 <out>/data --out <out>/prep (checks keys against these ids).
# The copy needs `npm ci` in ml/model/js. Pod `gpu` paths; ~10 min on its cores.
set -euo pipefail
REPO=$(realpath "${1:?repo copy}"); OUT=$(realpath -m "${2:?out dir}")
HERE=$(cd "$(dirname "$0")" && pwd)
V13=/workspace/ml-model/data-v13
REALNEG=/workspace/ml-model/repo-v13/ml/model/out/realneg.jsonl
DEVPAIRS=/workspace/shared/devpairs-v2/screens.jsonl
DEVHARD=${DEVHARD:-/workspace/bakeoff-bytes/shared/devhard/screens.jsonl}
JOBS=${JOBS:-40}
export PATH=/workspace/node/bin:$PATH
mkdir -p "$OUT/enc" "$OUT/data" "$OUT/keys"
mkdir -p "$OUT/cli/ml/bakeoff/bytes" "$OUT/cli/ml/model"
ln -sfn "$REPO/core" "$OUT/cli/core"
ln -sfn "$REPO/ml/model/js" "$OUT/cli/ml/model/js"
cp "$HERE/keys-cli.ts" "$OUT/cli/ml/bakeoff/bytes/keys-cli.ts"
{
  for k in $(seq 0 31); do echo "$V13/shards/train-$k.jsonl $OUT/enc/train-$k --keep-neg 0.6 --seed $k"; done
  for k in $(seq 0 7); do echo "$V13/shards/dev-$k.jsonl $OUT/enc/dev-$k"; done
  echo "$REALNEG $OUT/enc/realneg"
  echo "$DEVPAIRS $OUT/enc/devpairs"
  echo "$REPO/eval/realdev/screens.jsonl $OUT/enc/realdev"
  echo "$DEVHARD $OUT/enc/devhard"
} > "$OUT/jobs.txt"
cd "$REPO/ml/model/js"
{ sed 's|^|src/ids-cli.ts |' "$OUT/jobs.txt"; sed "s|^|$OUT/cli/ml/bakeoff/bytes/keys-cli.ts |" "$OUT/jobs.txt"; } |
  xargs -P "$JOBS" -L 1 nice -n 10 npx tsx > "$OUT/encode.log" 2>&1
for split in train dev; do
  n=32; [ "$split" = dev ] && n=8
  for ext in ids.bin labels.bin meta.jsonl; do
    : > "$OUT/data/$split.$ext"
    for k in $(seq 0 $((n - 1))); do cat "$OUT/enc/$split-$k.$ext" >> "$OUT/data/$split.$ext"; done
  done
done
for ext in ids.bin labels.bin; do
  for _ in $(seq 30); do cat "$OUT/enc/realneg.$ext" >> "$OUT/data/train.$ext"; done
done
for s in devpairs realdev realneg devhard; do
  for ext in ids.bin labels.bin meta.jsonl; do cp "$OUT/enc/$s.$ext" "$OUT/data/$s.$ext"; done
done
cp "$V13/split.json" "$V13/families.json" "$OUT/data/"
for f in "$OUT"/enc/*.keys.jsonl; do ln -sfn "$f" "$OUT/keys/$(basename "$f")"; done
echo "core: $(git -C "$REPO" rev-parse HEAD 2>/dev/null || cat "$REPO/ORIGIN")"
(cd "$OUT/data" && sha256sum train.ids.bin dev.ids.bin devpairs.ids.bin realdev.ids.bin devhard.ids.bin)
echo ENCODE DONE
