#!/usr/bin/env bash
# Leave-one-app-out data, step 1: screens of the stock-app families (oh_*) from this branch's templates, overlap
# filter, the three gates, then ids at the ML lane's core pin, so they can be appended to ml-model's v11 (18 families,
# same pin, same split seed).
# <pin checkout>/CORE_COMMIT holds the pin's full hash.
# Usage: ml/loao/make_oh.sh <code checkout> <pin checkout (core f1b50e2)> <out dir> <families, comma-separated>
set -euo pipefail
CODE=$(realpath "${1:?code checkout}")
PIN=$(realpath "${2:?checkout at the core pin}")
OUT=$(realpath -m "${3:?out dir}")
FAMS=${4:?families, e.g. oh_store,oh_settings,oh_files,oh_contacts}
PY=${PY:-python}
NTRAIN=${NTRAIN:-15000}   # screens per family (v11: ~15.6k per family)
NDEV=${NDEV:-1500}
NF=$(tr ',' '\n' <<< "$FAMS" | wc -l)
SH=16
mkdir -p "$OUT/raw" "$OUT/chunks"
cd "$CODE/ml/model"
per=$(( NTRAIN * NF / SH ))
for k in $(seq 0 $((SH - 1))); do
  nice -n 10 $PY py/gen.py --out "$OUT/raw/train.$k.jsonl" --n $per --start $((1000000 + k * per)) --seed $((41 + k)) \
    --split-seed 1234 --pair-rate 0 --only "$FAMS" &
done
dper=$(( NDEV * NF / 4 ))
for k in 0 1 2 3; do
  nice -n 10 $PY py/gen.py --out "$OUT/raw/dev.$k.jsonl" --n $dper --start $((2000000 + k * dper)) --seed $((61 + k)) \
    --split-seed 1234 --pair-rate 0 --only "$FAMS" --allow-unseen &
done
wait
for f in "$OUT"/raw/*.split.json; do cmp "$f" "$OUT/raw/train.0.jsonl.split.json"; done
cp "$OUT/raw/train.0.jsonl.split.json" "$OUT/split.json"
# The unseen-word split comes from core's word lists: generate with the pin's core/ in the code checkout, so the
# split matches the data these screens are appended to (REF_SPLIT, e.g. v11's split.json).
[ -z "${REF_SPLIT:-}" ] || cmp "$OUT/split.json" "$REF_SPLIT" || { echo "split differs from $REF_SPLIT"; exit 1; }
cat "$OUT"/raw/train.{0..15}.jsonl > "$OUT/train.raw.jsonl"
cat "$OUT"/raw/dev.{0..3}.jsonl > "$OUT/dev.raw.jsonl"
cd "$PIN/ml/model/js"
for f in train dev; do nice -n 10 npx tsx src/drop-overlap-cli.ts "$OUT/$f.raw.jsonl" "$OUT/$f.jsonl"; done
cd "$OUT"
split -l 2000 -d -a 3 --additional-suffix=.jsonl train.jsonl chunks/train-
split -l 2000 -d -a 3 --additional-suffix=.jsonl dev.jsonl chunks/dev-
cd "$PIN/eval"
gate() {
  local f=$1
  npm run -s testset:overlap -- "$f" && npm run -s pairs:overlap -- "$f" && npm run -s testset:overlap -- --dir realdev "$f"
}
export -f gate
ls "$OUT"/chunks/*.jsonl | nice -n 10 xargs -P 32 -I{} bash -c 'gate {} > {}.gate.txt 2>&1 || echo FAIL {}' \
  | tee "$OUT/gate-failures.txt"
[ ! -s "$OUT/gate-failures.txt" ] || { echo "GATE FAILED"; exit 1; }
cat "$OUT"/chunks/*.gate.txt > "$OUT/gate.txt"
echo "gates: $(ls "$OUT"/chunks/*.jsonl | wc -l) files, 0 failing"
cd "$PIN/ml/model/js"
nice -n 10 npx tsx src/ids-cli.ts "$OUT/train.jsonl" "$OUT/train" --keep-neg 0.6 --seed 1
nice -n 10 npx tsx src/ids-cli.ts "$OUT/dev.jsonl" "$OUT/dev"
# realdev candidates at the pin: this branch's frozen_candidates.ts (the pin's copy takes no set dir and always reads
# the frozen test set) run against the pin's core, then every id checked against realdev's nodes.
cp "$CODE/scripts/ml/frozen_candidates.ts" "$PIN/scripts/ml/frozen_candidates_dir.ts"
cd "$PIN/eval"
npx tsx ../scripts/ml/frozen_candidates_dir.ts "$PIN/eval/realdev" > "$OUT/realdev-candidates.jsonl"
$PY -c "
import json, sys
ids = {json.loads(l)['id'] for l in open(sys.argv[1]) if json.loads(l).get('kind') == 'node'}
bad = [c['id'] for c in map(json.loads, open(sys.argv[2])) if c['id'] not in ids]
assert not bad, f'{len(bad)} candidates outside realdev, e.g. {bad[:3]}'
" "$PIN/eval/realdev/nodes.jsonl" "$OUT/realdev-candidates.jsonl"
cp "$PIN/CORE_COMMIT" "$OUT/CORE_COMMIT"   # written by whoever made the pin checkout (git rev-parse)
echo OH DONE
