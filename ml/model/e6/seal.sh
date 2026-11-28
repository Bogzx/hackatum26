#!/usr/bin/env bash
# Seal the E6 pre-registration packet of one finished run (on the pod that holds the run and its data): ONNX export
# with parity, per-candidate logit/g on the dev sets, the realdev operating point at the matched budget (full-precision
# threshold), and MANIFEST.sha256 over every input array, the family map, gates, config, checkpoint and outputs.
# Fails closed (stops on any failed step; the run must have exited 0 and its data must hold GATES_OK).
# Usage: D=<data dir> CODE_ROOT=<repo copy> PRIOR=<pi.json> PAIRS=<devpairs pairs.jsonl> FAMILIES=<map> PY=<python>
#        [EVAL_CHECK=<eval dir of a checkout with #381's --candidates>] bash seal.sh <run dir> <packet dir> [budget=68]
set -euo pipefail
RUN=$(realpath "${1:?run dir}")
PK=$(realpath -m "${2:?packet dir}")
BUDGET=${3:-68}
D=${D:?data dir}
ROOT=${CODE_ROOT:?repo copy}
PRIOR=${PRIOR:?prior json}
PY=${PY:-python3}
export PATH=/workspace/node/bin:$PATH
[ -f "$D/GATES_OK" ] || { echo "no $D/GATES_OK" >&2; exit 1; }
[ -f "$RUN/metrics.json" ] && [ -f "$RUN/model.pt" ] || { echo "$RUN is not a finished run" >&2; exit 1; }
mkdir -p "$PK"
cp "$RUN"/config.json "$RUN"/metrics.json "$RUN"/model.pt "$RUN"/log.txt "$RUN"/devpairs-pred.jsonl "$PK/"
cd "$ROOT/ml/model/py"
"$PY" e6_export.py --run "$RUN" --data "$D" --split dev --prior "$PRIOR" --pairs "${PAIRS:?devpairs pairs.jsonl}"
cp "$RUN"/g.onnx "$RUN"/golden-io.json "$RUN"/export.json "$RUN"/prior-int8.bin "$RUN"/prior-scale.json "$PK/"
"$PY" e6_dump.py --run "$RUN" --prior "$PRIOR" --labels --check-saved --out "$PK/dev" \
  --set dev="$D/dev" --set realdev="$D/realdev" --set devhard="$D/devhard"
for n in realdev devhard; do
  printf '{"encoding_core": "%s", "encoder": "e6 word-blind", "run": "%s"}\n' "$(cat "$D/ENCODED_AT")" \
    "$(basename "$RUN")" > "$PK/dev/$n-pred.meta.json"
done
cd "${EVAL_CHECK:-$ROOT/eval}"
npm run -s realdev:score -- --pred "e6=$PK/dev/realdev-pred.jsonl" --budget "$BUDGET" --candidates > "$PK/realdev-score.txt"
cd "$ROOT/eval"
npx tsx ../ml/model/js/src/e6-matched.ts realdev "$PK/dev/realdev-pred.jsonl" "$BUDGET" > "$PK/realdev-matched.json"
cat "$PK/realdev-score.txt" "$PK/realdev-matched.json"
{
  echo "# E6 packet $(basename "$RUN"), sealed $(date -u +%FT%TZ)"
  echo "# code: $(cat "$ROOT/COMMIT" 2>/dev/null || git -C "$ROOT" rev-parse HEAD); arrays encoded at: $(cat "$D/ENCODED_AT")"
  sha256sum "$D"/*.bin "$D"/*.meta.jsonl "$D"/GATES_OK "$D"/gate-*.txt "$D"/ENCODED_AT
  sha256sum "$PRIOR" "${FAMILIES:?family map}" "$PAIRS"
  cd "$PK" && find . -type f ! -name MANIFEST.sha256 | sort | xargs sha256sum
} > "$PK/MANIFEST.sha256"
sha256sum "$PK/MANIFEST.sha256"
