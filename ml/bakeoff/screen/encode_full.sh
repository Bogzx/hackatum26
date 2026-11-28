#!/usr/bin/env bash
# Re-encode data-v13's training screens keeping every negative (D1's data keeps 0.6): a model that reads the whole
# screen must see the screens it will see on the phone. Same screens, same core as the data dir. Run on a pod:
#   encode_full.sh <repo copy the data was made from> <data dir> <out dir>
set -euo pipefail
REPO=$(realpath "${1:?repo}")
DATA=$(realpath "${2:?data dir}")
OUT=$(realpath -m "${3:?out dir}")
export PATH=/workspace/node/bin:$PATH
mkdir -p "$OUT"
cd "$REPO/ml/model/js"
{
  for f in "$DATA"/shards/train-[0-9]*.jsonl; do
    case $f in *.meta.jsonl | *.raw.jsonl) continue ;; esac
    echo "$f $OUT/$(basename "$f" .jsonl)"
  done
  echo "$REPO/ml/model/out/realneg.jsonl $OUT/realneg"
} | xargs -P 32 -L 1 nice -n 10 npx tsx src/ids-cli.ts
echo ENCODE DONE
