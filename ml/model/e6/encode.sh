#!/usr/bin/env bash
# Encode every E6 split from its screens with ENC_JS's core (word-blind ids too), cut realdev/devhard to scored
# nodes, concatenate the shards. Run again at the freeze checkout: every array then comes from that one commit.
# Fails closed.
set -euo pipefail
export PATH=/workspace/node/bin:$PATH
D=${D:-/workspace/d2-e6/data2}
ENC_JS=${ENC_JS:-/workspace/d2-e6/repo/ml/model/js}
PY=${PY:-/root/d2/venv/bin/python}
DEVPAIRS=${DEVPAIRS:-/workspace/d2-e6/devpairs-v2/screens.jsonl}
REALDEV=${REALDEV:-/workspace/d2-e6/repo2/eval/realdev}
DEVHARD=${DEVHARD:-/workspace/d2-e6/devhard}
SPLITS=${SPLITS:-ho-train full-train ho-dev dev}
cd "$ENC_JS"
for s in $SPLITS; do ls "$D/$s"/s*.jsonl | grep -v meta | sed 's/\.jsonl$//'; done |
  xargs -P 32 -I{} sh -c 'nice -n 10 npx tsx src/e6-ids-cli.ts {}.jsonl {} > {}.ids.log'
npx tsx src/e6-ids-cli.ts "$DEVPAIRS" "$D/devpairs" > "$D/devpairs.ids.log"
npx tsx src/e6-ids-cli.ts "$REALDEV/screens.jsonl" "$D/realdev-all" > "$D/realdev-all.ids.log"
npx tsx src/e6-ids-cli.ts "$DEVHARD/screens.jsonl" "$D/devhard-all" > "$D/devhard-all.ids.log"
cd ../py
"$PY" e6_realdev.py --prefix "$D/realdev-all" --nodes "$REALDEV/nodes.jsonl" --out "$D/realdev"
"$PY" e6_realdev.py --prefix "$D/devhard-all" --nodes "$DEVHARD/nodes.jsonl" --out "$D/devhard"
for s in $SPLITS; do
  n=$(ls "$D/$s"/s*.ids.bin | wc -l)
  for x in ids.bin blind.bin labels.bin cpos.bin meta.jsonl; do
    : > "$D/$s.$x"
    for i in $(seq 0 $((n - 1))); do cat "$D/$s/s$i.$x" >> "$D/$s.$x"; done
  done
  rows=$(( $(stat -c %s "$D/$s.blind.bin") / 256 ))
  [ "$rows" -eq "$(wc -l < "$D/$s.meta.jsonl")" ] || { echo "$s: blind rows != meta lines" >&2; exit 1; }
  echo "$s: $n shards, $rows candidates"
done
(cd "$ENC_JS/../../.." && git rev-parse HEAD 2>/dev/null || cat CORE_PIN COMMIT 2>/dev/null || true) > "$D/ENCODED_AT"
echo ENCODE DONE
