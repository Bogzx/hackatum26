"""B3 alone: how well does "the word repeats in its slot of every row" separate chrome from content, with no model?

Score per candidate: 1 - sib_at_pos_share (varies = identifier-like). Candidates without sibling rows get no score.
Reports, per split: coverage, AUC (personal over harmless) among covered candidates, and what a "repeated in at
least half of the rows -> chrome" rule would clear (share of harmless words) and wrongly clear (share of values).

Usage: python b3.py --data <dir> dev devpairs realdev
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

import gbdt
import lofo


def report(x: np.ndarray, y: np.ndarray, names: list[str], min_peers: int) -> dict:
    peers = x[:, names.index("sib_peers")]
    share = x[:, names.index("sib_at_pos_share")] / 1000
    has = peers >= min_peers
    yc, sc = y[has], share[has]
    repeated = sc >= 0.5
    pos, neg = yc == 1, yc == 0
    return {"min_peers": min_peers, "candidates": int(len(y)), "covered": int(has.sum()),
            "covered_values": int(pos.sum()), "values": int((y == 1).sum()),
            "auc_varies": lofo.auc(1 - sc, yc) if pos.any() and neg.any() else None,
            "harmless_called_chrome": float(repeated[neg].mean()) if neg.any() else None,
            "values_called_chrome": float(repeated[pos].mean()) if pos.any() else None,
            "personal_share_among_repeated": float(yc[repeated].mean()) if repeated.any() else None,
            "personal_share_among_varying": float(yc[~repeated].mean()) if (~repeated).any() else None}


def gold_labels(nodes: str, meta: list[dict]) -> np.ndarray:
    """1 where a candidate overlaps a gold span of its node (realdev's screens carry no labels)."""
    with open(nodes, encoding="utf-8") as fh:
        gold = {r["id"]: r["spans"] for r in map(json.loads, fh) if r.get("kind") == "node"}
    return np.array([any(m["start"] < s["end"] and s["start"] < m["end"]
                         for s in gold.get(f"{m['screen']}:{m['node']}", [])) for m in meta], np.uint8)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--nodes", default="", help="realdev nodes.jsonl: its gold spans label the realdev split")
    ap.add_argument("splits", nargs="+")
    a = ap.parse_args()
    data = Path(a.data)
    names = json.loads((data / "features.json").read_text())["names"]
    for split in a.splits:
        x, y, meta = gbdt.load(data, split)
        if split == "realdev":
            y = gold_labels(a.nodes, meta)
        for min_peers in [1, 2]:
            print(json.dumps({"split": split, **report(np.asarray(x), y, names, min_peers)}))


if __name__ == "__main__":
    main()
