#!/usr/bin/env bash
# Score one eval set with a trained E6 run, at THIS checkout's core: encode the set's screens (e6-ids-cli.ts, word-blind
# ids too), keep the candidates of its scored nodes (e6_realdev.py), then e6_dump.py writes
#   <out>/<name>.jsonl            one line per candidate {"id": "<screen>:<node>", "start", "end", "logit", "g"}
#   <out>/<name>-pred.jsonl       the scorer's prediction file (per node, spans with sigmoid(logit))
#   <out>/<name>-pred.meta.json   {"encoding_core": <this checkout's commit>, ...} (eval/src/testset/load.ts reads it)
# Fails closed. The set dir holds screens.jsonl and nodes.jsonl (realdev's format: eval/realdev, eval/pairs, devhard,
# the frozen test set). Needs ml/model/js/node_modules (npm ci) and a Python with torch + numpy.
# Usage: bash ml/model/e6/predict.sh <set dir> <name> <run dir> <prior pi.json> <out dir> [--labels]
set -euo pipefail
SET=$(realpath "${1:?set dir}")
NAME=${2:?name}
RUN=$(realpath "${3:?run dir}")
PRIOR=$(realpath "${4:?prior json}")
OUT=$(realpath -m "${5:?out dir}")
LABELS=${6:-}
PY=${PY:-python3}
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
COMMIT=$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || cat "$ROOT/COMMIT")
[ -f "$SET/screens.jsonl" ] && [ -f "$SET/nodes.jsonl" ] || { echo "$SET needs screens.jsonl and nodes.jsonl" >&2; exit 1; }
mkdir -p "$OUT"
(cd "$ROOT/ml/model/js" && npx tsx src/e6-ids-cli.ts "$SET/screens.jsonl" "$OUT/$NAME-all" > "$OUT/$NAME-all.ids.log")
(cd "$ROOT/ml/model/py" && "$PY" e6_realdev.py --prefix "$OUT/$NAME-all" --nodes "$SET/nodes.jsonl" --out "$OUT/$NAME")
# shellcheck disable=SC2086
(cd "$ROOT/ml/model/py" && "$PY" e6_dump.py --run "$RUN" --prior "$PRIOR" --set "$NAME=$OUT/$NAME" --out "$OUT" $LABELS)
printf '{"encoding_core": "%s", "encoder": "e6 word-blind (ml/model/js/src/e6-encode.ts)", "run": "%s"}\n' \
  "$COMMIT" "$(basename "$RUN")" > "$OUT/$NAME-pred.meta.json"
echo "$NAME: $(wc -l < "$OUT/$NAME.jsonl") candidates -> $OUT/$NAME.jsonl, $OUT/$NAME-pred.jsonl (encoded at $COMMIT)"
