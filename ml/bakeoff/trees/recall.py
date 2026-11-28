"""Recall at a false-positive rate on the bake-off's held-out families, for any system's heldout.jsonl. The
threshold gives that rate on the held-out harmless candidates themselves: what the ranking can do there. (A
threshold carried over from seen screens is in gbdt.py's metrics.json under "holdout".)

Usage: python recall.py --meta <bundle>/heldout.meta.jsonl <name>=<heldout.jsonl> ...
"""

from __future__ import annotations

import argparse
import json

import numpy as np

import gbdt  # puts ml/model/py on the path
import lofo


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", required=True)
    ap.add_argument("preds", nargs="+")
    a = ap.parse_args()
    with open(a.meta, encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    y = np.array([m["label"] for m in meta], np.uint8)
    print("| system | AUC | " + " | ".join(f"recall at {100 * f}% FPR" for f in lofo.FPRS) + " |")
    print("|---|---|" + "---|" * len(lofo.FPRS))
    for spec in a.preds:
        name, path = spec.split("=", 1)
        with open(path, encoding="utf-8") as fh:
            got = {(r["id"], s["start"], s["end"]): s["score"] for r in map(json.loads, fh) for s in r["spans"]}
        s = np.array([got[(m["id"], m["start"], m["end"])] for m in meta])
        ops = gbdt.operating_points(s, y)
        cells = " | ".join(f"{100 * ops[str(f)]['recall']:.1f}" for f in lofo.FPRS)
        print(f"| {name} | {lofo.auc(s, y):.4f} | {cells} |")


if __name__ == "__main__":
    main()
