#!/usr/bin/env bash
# E6 context net: g.onnx -> MindSpore Lite .ms (fp32, and 8-bit weight quantisation), host equality check against
# golden-io.json (logit per golden input) and host latency (benchmark, 1 thread).
# Usage: ml/model/convert_e6.sh <run dir with g.onnx + golden-io.json> [<mindspore-lite-2.3.1-linux-x64 dir>]
set -euo pipefail
RUN=${1:?run dir}
M=${2:-$HOME/work/blindfold-ml/mindspore-lite-2.3.1-linux-x64}
export LD_LIBRARY_PATH="$M/tools/converter/lib:$M/runtime/lib:${LD_LIBRARY_PATH:-}"
TMP=$(mktemp -d)
printf '[common_quant_param]\nquant_type=WEIGHT_QUANT\nbit_num=8\nmin_quant_weight_size=0\nmin_quant_weight_channel=16\n' \
  > "$TMP/wq.cfg"
"$M/tools/converter/converter/converter_lite" --fmk=ONNX --modelFile="$RUN/g.onnx" --outputFile="$RUN/g" \
  --inputShape=ids:1,64 | tail -1
"$M/tools/converter/converter/converter_lite" --fmk=ONNX --modelFile="$RUN/g.onnx" --outputFile="$RUN/g-int8" \
  --inputShape=ids:1,64 --configFile="$TMP/wq.cfg" | tail -1
python3 - "$RUN/golden-io.json" "$TMP" <<'PY'
import json, struct, sys
g = json.load(open(sys.argv[1]))
for i, (ids, z) in enumerate(zip(g["ids"], g["logit"])):
    open(f"{sys.argv[2]}/in{i}.bin", "wb").write(struct.pack(f"<{len(ids)}i", *ids))
    open(f"{sys.argv[2]}/out{i}.txt", "w").write(f"logit 1 1\n{z}\n")
PY
N=$(ls "$TMP"/in*.bin | wc -l)
for m in g g-int8; do
  ok=0; worst=0
  for i in $(seq 0 $((N - 1))); do
    "$M/tools/benchmark/benchmark" --modelFile="$RUN/$m.ms" --inDataFile="$TMP/in$i.bin" \
      --benchmarkDataFile="$TMP/out$i.txt" --accuracyThreshold=0.05 --numThreads=1 > "$TMP/b$i.log" 2>&1 && ok=$((ok + 1))
  done
  bias=$(grep -h "Mean bias of all nodes" "$TMP"/b*.log | sort | tail -1)
  lat=$("$M/tools/benchmark/benchmark" --modelFile="$RUN/$m.ms" --inDataFile="$TMP/in0.bin" --numThreads=1 \
    --loopCount=500 --warmUpLoopCount=50 2>&1 | grep -o "AvgRunTime = [0-9.]* ms")
  echo "$m.ms: $(stat -c %s "$RUN/$m.ms") bytes; $ok of $N golden inputs within 5%; worst: $bias; $lat (1 thread)"
done
rm -f "$TMP"/in*.bin "$TMP"/out*.txt "$TMP"/b*.log "$TMP/wq.cfg" && rmdir "$TMP"
