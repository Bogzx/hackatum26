"""Prediction file from a shipped BX model dir (bx.py ship) and keys-cli.ts / ids-cli.ts output for the same
screens: numpy + onnxruntime only. A key's grams come from its bytes, so any key works, seen in training or not.

Usage: python bx_predict.py --model <dir> --keys <set.keys.jsonl> --meta <set.meta.jsonl> --out <pred.jsonl>
       [--nodes <nodes.jsonl> | -]   (only the nodes listed there, the scorer rejects others; - = all)
"""

import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort

from bx import GMAX, SEQ, grams, node_ids, pred_lines, read_json, read_meta, split_key, write_pred


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--keys", required=True)
    ap.add_argument("--meta", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--nodes", default="")
    a = ap.parse_args()
    model = Path(a.model)
    cfg = read_json(model / "config.json")
    prefixes, buckets, mode = cfg["prefixes"], cfg["buckets"], cfg["grams"]
    meta = read_meta(Path(a.meta))
    with open(a.keys, encoding="utf-8") as fh:
        rows = [json.loads(line) for line in fh if line.strip()]
    assert len(rows) == len(meta), f"{len(rows)} key rows, {len(meta)} meta rows"
    cache: dict[str, tuple[list[int], int]] = {}
    g = np.zeros((len(rows), SEQ, GMAX), dtype=np.int64)
    pre = np.zeros((len(rows), SEQ), dtype=np.int64)
    for i, row in enumerate(rows):
        for j, k in enumerate(row):
            if k not in cache:
                p, v = split_key(k)
                if p not in prefixes:
                    raise SystemExit(f"key {k!r}: prefix {p!r} unknown to the model")
                gs = grams(v, buckets, mode)
                cache[k] = (gs if len(gs) <= GMAX else gs[: GMAX - 1] + [gs[-1]], prefixes[p])
            gs, pid = cache[k]
            g[i, j, : len(gs)] = gs
            pre[i, j] = pid
    sess = ort.InferenceSession(str(model / "bx.onnx"), providers=["CPUExecutionProvider"])
    scores = np.zeros(len(rows), dtype=np.float32)
    for at in range(0, len(rows), 512):
        scores[at : at + 512] = sess.run(["p"], {"grams": g[at : at + 512], "prefix": pre[at : at + 512]})[0][
            :, 1
        ]
    wanted = node_ids("" if a.nodes == "-" else a.nodes)
    if wanted is not None and not wanted:
        raise SystemExit(f"{a.nodes}: no 'kind': 'node' lines; pass --nodes - to keep every node")
    pred = pred_lines(meta, scores)
    write_pred(Path(a.out), pred, wanted)
    kept = len(pred) if wanted is None else len(set(pred) & wanted)
    print(f"{len(rows)} candidates, {len(cache)} distinct keys, {kept} nodes written -> {a.out}")


if __name__ == "__main__":
    main()
