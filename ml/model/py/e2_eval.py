"""E2 evaluation of one D1/A1 run trained on an e2_data.py subset: transfer to the held-out families (from the run's
dev-scores.npy) and to realdev (real Oniro screens, a dev set), at thresholds set on the trained families' dev
rows, as the phone would fix them before it meets a new kind of screen.

Usage: python e2_eval.py --run <run dir> --data <subset dir> --realdev <candidates.jsonl> --nodes <nodes.jsonl>
       [--out <e2 json>] [--pred <realdev pred.jsonl>]
realdev candidates come from `cd eval && npx tsx ../scripts/ml/frozen_candidates.ts realdev` (control labels left
out, as the phone does); a candidate is personal when it overlaps a gold span of its node.
"""

from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
from lofo import auc, threshold_at
from train import D1
from train_view import structure_off

FPRS = [0.001, 0.01, 0.05]


def realdev(cands: list[dict], nodes: dict[str, list[dict]]) -> tuple[np.ndarray, np.ndarray]:
    ids = np.array([c["ids"] for c in cands], dtype=np.int32)
    y = np.array([any(s["start"] < c["end"] and c["start"] < s["end"] for s in nodes.get(c["id"], []))
                  for c in cands], dtype=np.uint8)
    return ids, y


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--realdev", required=True)
    ap.add_argument("--nodes", required=True)
    ap.add_argument("--out", default="")
    ap.add_argument("--pred", default="")
    a = ap.parse_args()
    run, data = Path(a.run), Path(a.data)
    cfg = json.load(open(run / "config.json"))
    sub = json.load(open(data / "subset.json"))
    names = json.load(open(data / "families.json"))
    s = np.load(run / "dev-scores.npy")
    y = np.fromfile(data / "dev.labels.bin", dtype=np.uint8)
    fam = np.fromfile(data / "dev.family.bin", dtype=np.uint8)
    assert len(s) == len(y) == len(fam)
    held = np.isin(fam, [names.index(f) for f in sub["heldout"]])
    trained = np.isin(fam, [names.index(f) for f in sub["families"] if f in names])
    thr = {str(f): threshold_at(s[trained], y[trained], f) for f in FPRS}
    out: dict = {"run": str(run), "arch": "A1" if cfg.get("ablate") == "structure" else "D1", "k": sub["k"],
                 "seed": sub["seed"], "families": sub["families"], "distinct_rows": sub["distinct_rows"],
                 "in_auc": auc(s[trained], y[trained]), "held_auc": auc(s[held], y[held])}
    out["held_auc_by_family"] = {f: auc(s[fam == names.index(f)], y[fam == names.index(f)]) for f in sub["heldout"]}
    out["held_auc_family_mean"] = float(np.mean(list(out["held_auc_by_family"].values())))
    out["held_at_in_fpr"] = {f: {"recall": float((s[held & (y == 1)] >= t).mean()),
                                 "fpr": float((s[held & (y == 0)] >= t).mean())} for f, t in thr.items()}

    cands = [json.loads(line) for line in open(a.realdev, encoding="utf-8") if line.strip()]
    nodes: dict[str, list[dict]] = {}
    for line in open(a.nodes, encoding="utf-8"):
        n = json.loads(line)
        if n.get("kind") == "node":
            nodes[n["id"]] = n["spans"]
    r_ids, r_y = realdev(cands, nodes)
    if cfg.get("ablate") == "structure":
        r_ids = structure_off(r_ids)
    model = D1(cfg["vocab"], cfg["width"], cfg["layers"], dropout=0.0)
    model.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    model.eval()
    with torch.no_grad():
        r_s = model(torch.from_numpy(r_ids))[:, 1].numpy()
    out["realdev"] = {"n": len(r_y), "positives": int(r_y.sum()), "auc": auc(r_s, r_y),
                      "at_in_fpr": {f: {"recall": float((r_s[r_y == 1] >= t).mean()),
                                        "fpr": float((r_s[r_y == 0] >= t).mean())} for f, t in thr.items()}}
    if a.pred:
        pred: dict[str, list[dict]] = defaultdict(list)
        for c, sc in zip(cands, r_s):
            pred[c["id"]].append({"start": c["start"], "end": c["end"], "score": float(sc)})
        with open(a.pred, "w", encoding="utf-8") as fh:
            for k, v in pred.items():
                fh.write(json.dumps({"id": k, "spans": v}) + "\n")
    text = json.dumps(out)
    if a.out:
        open(a.out, "w").write(text + "\n")
    print(text)


if __name__ == "__main__":
    main()
