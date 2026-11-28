#!/usr/bin/env bash
# ONNX -> MindSpore Lite .ms with converter_lite 2.3.1, then a host equality check of the .ms against the ONNX
# outputs in golden-io.json (MindSpore Lite benchmark, one golden input at a time).
# Usage: ml/model/convert.sh <run dir with pii.onnx + golden-io.json> [<mindspore-lite-2.3.1-linux-x64 dir>]
set -euo pipefail
RUN=${1:?run dir}
M=${2:-$HOME/work/blindfold-ml/mindspore-lite-2.3.1-linux-x64}
export LD_LIBRARY_PATH="$M/tools/converter/lib:$M/runtime/lib:${LD_LIBRARY_PATH:-}"
"$M/tools/converter/converter/converter_lite" --fmk=ONNX --modelFile="$RUN/pii.onnx" --outputFile="$RUN/pii" \
  --inputShape=ids:1,64 | tail -1
TMP=$(mktemp -d)
python3 - "$RUN/golden-io.json" "$TMP" <<'PY'
import json, struct, sys
g = json.load(open(sys.argv[1]))
for i, (ids, p) in enumerate(zip(g["ids"], g["p"])):
    open(f"{sys.argv[2]}/in{i}.bin", "wb").write(struct.pack(f"<{len(ids)}i", *ids))
    open(f"{sys.argv[2]}/out{i}.txt", "w").write(f"p 2 1 2\n{p[0]} {p[1]}\n")
print(len(g["ids"]))
PY
N=$(ls "$TMP"/in*.bin | wc -l)
FAIL=0
for i in $(seq 0 $((N - 1))); do
  if ! "$M/tools/benchmark/benchmark" --modelFile="$RUN/pii.ms" --inDataFile="$TMP/in$i.bin" \
      --benchmarkDataFile="$TMP/out$i.txt" --accuracyThreshold=0.01 --numThreads=1 > "$TMP/b$i.log" 2>&1; then
    FAIL=$((FAIL + 1)); tail -3 "$TMP/b$i.log"
  fi
done
grep -h "Mean bias of all nodes" "$TMP"/b*.log | sort | tail -1
echo "ms vs onnx: $((N - FAIL)) of $N golden inputs within the benchmark threshold; $(stat -c %s "$RUN/pii.ms") bytes"
rm -f "$TMP"/in*.bin "$TMP"/out*.txt "$TMP"/b*.log && rmdir "$TMP"
[ "$FAIL" -eq 0 ]
