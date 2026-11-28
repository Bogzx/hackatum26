#!/usr/bin/env bash
# The bake-off row of one E6 run (on the pod): devpairs-v2 pairwise accuracy with 95% CI, realdev at the floor's
# matched harmless budget (masker's scorer), held-out-family AUC, bytes and ms per candidate (export.json).
# Usage: e6_row.sh <run dir> [<budget, default 105 = floor 88 at f1b50e2 + 17>] [<repo dir>]
set -euo pipefail
RUN=${1:?run dir}
BUDGET=${2:-105}
REPO=${3:-/workspace/d2-e6/repo}
PY=${PY:-/root/d2/venv/bin/python}
export PATH=/workspace/node/bin:$PATH
NAME=$(basename "$RUN")
cd "$REPO/ml/model/py"
$PY pairs_score.py --pairs /workspace/d2-e6/devpairs-v2/pairs.jsonl --pred "$NAME=$RUN/devpairs-pred.jsonl" \
  | grep -E "\| (all|kind=node|range=S) \|"
(cd "$REPO/eval" && npm run -s realdev:score -- --pred "$NAME=$RUN/realdev-pred.jsonl" --budget "$BUDGET" \
  | grep -E "budget|floor \+.*matched" && npx tsx ../ml/model/js/src/e6-matched.ts realdev "$RUN/realdev-pred.jsonl" "$BUDGET")
$PY - "$RUN" <<'PY'
import json, sys
from pathlib import Path
r = Path(sys.argv[1])
m = json.load(open(r / "metrics.json"))
e = json.load(open(r / "export.json")) if (r / "export.json").exists() else {}
print(json.dumps({"heldout_auc": m["heldout"]["auc"], "heldout_recall@in1%": m["heldout"]["at_in_fpr"]["0.01"]["recall"],
                  "params": m["params"], "beta": m["beta"], "int8_bytes": e.get("int8_bytes"),
                  "prior_int8_bytes": e.get("prior_int8_bytes"), "onnx_bytes": e.get("onnx_bytes"),
                  "ms_per_candidate": e.get("ms_per_candidate_onnxruntime_1thread")}))
PY
