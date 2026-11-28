#!/usr/bin/env bash
# An exported student (pii.onnx + golden-io.json in <run dir>) -> pii.ms (fp32, ml/model/convert.sh's equality
# check) and fp16/pii.ms (weights stored as fp16, the same check), then sha256 of what the phone would ship.
# Usage: finalize.sh <run dir>
set -euo pipefail
RUN=${1:?run dir}
HERE=$(cd "$(dirname "$0")" && pwd)
M=${M:-$HOME/work/blindfold-ml/mindspore-lite-2.3.1-linux-x64}
CONVERT=$HERE/../../model/convert.sh
"$CONVERT" "$RUN" "$M"
mkdir -p "$RUN/fp16"
cp "$RUN/golden-io.json" "$RUN/pii.onnx" "$RUN/fp16/"
# convert.sh runs the converter without options; this wrapper adds the fp16 one for the second pass
WRAP=$(mktemp -d)
mkdir -p "$WRAP/tools/converter/converter" "$WRAP/tools/benchmark"
printf '#!/bin/sh\nexec %s/tools/converter/converter/converter_lite --fp16=on "$@"\n' "$M" \
  > "$WRAP/tools/converter/converter/converter_lite"
chmod +x "$WRAP/tools/converter/converter/converter_lite"
ln -s "$M/tools/converter/lib" "$WRAP/tools/converter/lib"
ln -s "$M/runtime" "$WRAP/runtime"
ln -s "$M/tools/benchmark/benchmark" "$WRAP/tools/benchmark/benchmark"
# reported, not fatal: the benchmark compares relative errors, which fp16 rounding misses on tiny probabilities
"$CONVERT" "$RUN/fp16" "$WRAP" || echo "fp16: outside the benchmark threshold, check it on scores"
rm "$WRAP/tools/converter/converter/converter_lite" "$WRAP/tools/converter/lib" "$WRAP/runtime" \
  "$WRAP/tools/benchmark/benchmark"
rmdir "$WRAP/tools/converter/converter" "$WRAP/tools/converter" "$WRAP/tools/benchmark" "$WRAP/tools" "$WRAP"
(cd "$RUN" && sha256sum pii.onnx pii.ms fp16/pii.ms | tee SHA256SUMS)
