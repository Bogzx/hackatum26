#!/usr/bin/env bash
# Scores a PII model on the frozen test set the way the phone runs it: core's candidates and encoder, the model's
# score per candidate, then eval's scorer (floor alone, model alone, floor + model, at 0.5 and matched over-masking).
#
#   scripts/ml/score-frozen.sh MODEL.onnx [NAME] [-- extra testset:score args, e.g. --threshold 0.4]
#
# Needs node (eval/ dependencies installed with npm ci) and uv. Writes OUT=<mktemp dir>/{candidates,NAME}.jsonl and
# prints that folder. No model calls, no network once the Python packages are cached.
# Exit codes: 0 scored; 2 usage; 3 a step failed.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
MODEL=${1:?usage: score-frozen.sh MODEL.onnx [NAME] [-- testset:score args]}
shift
NAME=model
if [ $# -gt 0 ] && [ "$1" != "--" ]; then NAME=$1; shift; fi
[ $# -gt 0 ] && [ "$1" = "--" ] && shift
[ -f "$MODEL" ] || { echo "score-frozen: $MODEL not found" >&2; exit 2; }
MODEL=$(cd "$(dirname "$MODEL")" && pwd)/$(basename "$MODEL")
OUT=$(mktemp -d)

[ -d "$ROOT/eval/node_modules" ] || (cd "$ROOT/eval" && npm ci --no-audit --no-fund >/dev/null) || exit 3
(cd "$ROOT/eval" && npx tsx ../scripts/ml/frozen_candidates.ts > "$OUT/candidates.jsonl") || exit 3
uv run --quiet --with onnxruntime --with numpy python "$ROOT/scripts/ml/score_onnx.py" "$MODEL" \
  "$OUT/candidates.jsonl" "$OUT/$NAME.jsonl" || exit 3
(cd "$ROOT/eval" && npx tsx src/testset/cli.ts --pred "$NAME=$OUT/$NAME.jsonl" "$@") || exit 3
echo "score-frozen: files in $OUT"
