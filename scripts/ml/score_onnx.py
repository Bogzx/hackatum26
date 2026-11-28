"""Scores frozen_candidates.ts output with an ONNX PII model (ids int32 [1,64] -> p float32 [1,2], score = p[1])
and writes the prediction file eval's testset scorer reads: one line per node, {"id", "spans": [{start, end, score}]}.

  uv run --with onnxruntime --with numpy python scripts/ml/score_onnx.py MODEL.onnx candidates.jsonl preds.jsonl
"""

import json
import sys

import numpy as np
import onnxruntime as ort

model, cands, out = sys.argv[1:4]
session = ort.InferenceSession(model)
name = session.get_inputs()[0].name
by_node: dict[str, list[dict]] = {}
scores = []
with open(cands) as f:
    for line in f:
        c = json.loads(line)
        p = float(session.run(None, {name: np.array([c["ids"]], np.int32)})[0][0, 1])
        scores.append(p)
        by_node.setdefault(c["id"], []).append({"start": c["start"], "end": c["end"], "score": p})
with open(out, "w") as f:
    f.writelines(json.dumps({"id": node, "spans": spans}) + "\n" for node, spans in by_node.items())
a = np.array(scores)
print(f"score_onnx: {len(a)} candidates, score min {a.min():.3f} max {a.max():.3f}, >= 0.5: {int((a >= 0.5).sum())}",
      file=sys.stderr)
