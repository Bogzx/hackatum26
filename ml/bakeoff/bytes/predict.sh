#!/usr/bin/env bash
# predict.sh <repo root at the scoring commit> <screens.jsonl> <nodes.jsonl> <model dir> <out.jsonl>
# Candidates and keys from THAT checkout's core (ids-cli.ts for meta, keys-cli.ts from this directory for the keys,
# so this script works from any commit), then bx_predict.py. Needs `npm ci` in <root>/ml/model/js, node on PATH and
# BX_PY = a python with numpy + onnxruntime (default python3). Prints the core commit and the sha256 of the output.
set -euo pipefail
ROOT=$(realpath "${1:?repo root}"); SCREENS=$(realpath "${2:?screens}"); NODES=$(realpath "${3:?nodes}")
MODEL=$(realpath "${4:?model dir}"); OUT=$(realpath -m "${5:?out}")
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -f "$T"/set.ids.bin "$T"/set.labels.bin "$T"/set.meta.jsonl "$T"/set.keys.jsonl "$T"/ml/bakeoff/bytes/keys-cli.ts; rm -f "$T"/core "$T"/ml/model/js; rmdir "$T"/ml/bakeoff/bytes "$T"/ml/bakeoff "$T"/ml/model "$T"/ml "$T"' EXIT
mkdir -p "$T/ml/bakeoff/bytes" "$T/ml/model"
ln -s "$ROOT/core" "$T/core"
ln -s "$ROOT/ml/model/js" "$T/ml/model/js"
cp "$HERE/keys-cli.ts" "$T/ml/bakeoff/bytes/keys-cli.ts"
(cd "$ROOT/ml/model/js" && npx tsx src/ids-cli.ts "$SCREENS" "$T/set" && npx tsx "$T/ml/bakeoff/bytes/keys-cli.ts" "$SCREENS" "$T/set")
"${BX_PY:-python3}" "$HERE/bx_predict.py" --model "$MODEL" --keys "$T/set.keys.jsonl" --meta "$T/set.meta.jsonl" \
  --nodes "$NODES" --out "$OUT"
echo "core $(git -C "$ROOT" rev-parse HEAD 2>/dev/null || cat "$ROOT/ORIGIN" 2>/dev/null || echo unknown)"
sha256sum "$OUT"
