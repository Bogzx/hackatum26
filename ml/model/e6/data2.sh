#!/usr/bin/env bash
# E6 data v2: shards (gen2.sh), real negatives, devpairs/realdev/devhard, concat, then the gates (gates.sh), which
# write $D/GATES_OK only when all pass. Fails closed: any failing step stops the script with a non-zero exit.
# Generator/lookup/relabel from repo2 (this branch); drop-overlap and the encoder from ENC_JS (the core pin).
set -euo pipefail
export PATH=/workspace/node/bin:$PATH
HERE=$(cd "$(dirname "$0")" && pwd)
H=comms,media,orders,travel,wallet
D=${D:-/workspace/d2-e6/data2}
ENC_JS=${ENC_JS:-/workspace/d2-e6/repo/ml/model/js}      # core f1b50e2 until the freeze
EVAL=${EVAL:-/workspace/d2-e6/repo2/eval}
PY=${PY:-/root/d2/venv/bin/python}
RN=${RN:-/workspace/ml-model/repo-v14/ml/model/out/realneg.jsonl}
mkdir -p "$D"
{
for i in $(seq 0 31); do echo "ho-train $i 5000 $((1000 + i)) --exclude $H"; done
for i in $(seq 0 31); do echo "full-train $i 5000 $((2000 + i))"; done
for i in $(seq 0 7); do echo "ho-dev $i 1500 $((3000 + i)) --only $H --pair-rate 0 --twin-rate 0 --allow-unseen"; done
for i in $(seq 0 7); do echo "dev $i 1500 $((4000 + i)) --pair-rate 0 --twin-rate 0 --allow-unseen"; done
} | xargs -P 48 -L 1 nice -n 10 bash "$HERE/gen2.sh"
cp "$RN" "$D/realneg.jsonl"
[ "$(sha256sum < "$D/realneg.jsonl" | cut -c1-16)" = b8d3d546bcd22bb2 ] || { echo "realneg.jsonl changed" >&2; exit 1; }
for s in ho-train full-train; do
  : > "$D/$s/s32.jsonl"
  for k in $(seq 30); do cat "$D/realneg.jsonl" >> "$D/$s/s32.jsonl"; done
done
bash "$HERE/encode.sh"
F=$(ls "$D"/*/s*.jsonl | grep -v meta)
# shellcheck disable=SC2086
D=$D EVAL=$EVAL bash "$HERE/gates.sh" $F
echo DATA2 DONE
