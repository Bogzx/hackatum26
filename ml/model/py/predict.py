"""Prediction file for a set of screens, from a run's exported ONNX model (the onnxruntime twin of the phone's
.ms): one line per node, {"id": "<screen>:<node>", "spans": [{"start", "end", "score"}]}, code points.

Usage: python predict.py --onnx <run>/pii.onnx --ids <prefix> --out <pred.jsonl> [--nodes <nodes.jsonl>]
<prefix> is ids-cli.ts output (.ids.bin, .meta.jsonl). --nodes keeps only the node ids listed there (the scorer
rejects unknown ids); only the `id` field of each line is read.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
from train_view import structure_off

SEQ = 64


def model_input(onnx_path: str, ids: np.ndarray) -> np.ndarray:
    """The view the run's model was trained on: the A1 run (config ablate=structure) reads the structure-off view."""
    cfg_path = Path(onnx_path).with_name("config.json")
    if cfg_path.exists() and json.loads(cfg_path.read_text()).get("ablate") == "structure":
        return structure_off(ids)
    return ids


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--onnx", required=True)
    ap.add_argument("--ids", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--nodes", default="")
    a = ap.parse_args()
    ids = np.fromfile(a.ids + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    ids = model_input(a.onnx, ids)
    with open(a.ids + ".meta.jsonl", encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    wanted = None
    if a.nodes:
        wanted = set()
        with open(a.nodes, encoding="utf-8") as fh:
            for line in fh:
                rec = json.loads(line)
                if rec.get("kind") == "node":
                    wanted.add(rec["id"])
    import onnxruntime as ort

    sess = ort.InferenceSession(a.onnx, providers=["CPUExecutionProvider"])
    spans = defaultdict(list)
    for row, m in zip(ids, meta):
        p = sess.run(["p"], {"ids": row[None, :].astype(np.int32)})[0]
        spans[f"{m['screen']}:{m['node']}"].append({"start": m["start"], "end": m["end"], "score": float(p[0, 1])})
    with open(a.out, "w", encoding="utf-8") as fh:
        for k, v in spans.items():
            if wanted is None or k in wanted:
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    print(f"{len(meta)} candidates, {len(spans)} nodes -> {a.out}")


if __name__ == "__main__":
    main()
