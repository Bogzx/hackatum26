#!/usr/bin/env bash
# D2 (pii-screen-v1): ONNX -> MindSpore Lite .ms with converter_lite 2.3.1, a host equality check of the .ms against
# golden-io.json, and the host latency of one window (benchmark, 1 thread).
# Usage: ml/model/convert_d2.sh <run dir with pii.onnx + golden-io.json> [<mindspore-lite-2.3.1-linux-x64 dir>]
set -euo pipefail
RUN=${1:?run dir}
M=${2:-$HOME/work/blindfold-ml/mindspore-lite-2.3.1-linux-x64}
SEQ=128
export LD_LIBRARY_PATH="$M/tools/converter/lib:$M/runtime/lib:${LD_LIBRARY_PATH:-}"
"$M/tools/converter/converter/converter_lite" --fmk=ONNX --modelFile="$RUN/pii.onnx" --outputFile="$RUN/pii" \
  --inputShape=ids:1,$SEQ | tail -1
TMP=$(mktemp -d)
python3 - "$RUN/golden-io.json" "$TMP" "$SEQ" <<'PY'
import json, struct, sys
g = json.load(open(sys.argv[1]))
seq = int(sys.argv[3])
for i, (ids, p) in enumerate(zip(g["ids"], g["p"])):
    open(f"{sys.argv[2]}/in{i}.bin", "wb").write(struct.pack(f"<{len(ids)}i", *ids))
    open(f"{sys.argv[2]}/out{i}.txt", "w").write(f"p 3 1 {seq} 2\n" + " ".join(str(x) for x in p) + "\n")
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
"$M/tools/benchmark/benchmark" --modelFile="$RUN/pii.ms" --inDataFile="$TMP/in0.bin" --numThreads=1 \
  --loopCount=200 --warmUpLoopCount=20 2>&1 | grep -i "average\|min\|max" | head -3
echo "ms vs onnx: $((N - FAIL)) of $N golden windows within the benchmark threshold; $(stat -c %s "$RUN/pii.ms") bytes"
rm -f "$TMP"/in*.bin "$TMP"/out*.txt "$TMP"/b*.log && rmdir "$TMP"
[ "$FAIL" -eq 0 ]
