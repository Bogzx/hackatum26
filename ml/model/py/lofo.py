"""Leave-one-family-out: which template family each candidate row came from, and how a model trained without a
family does on it (numpy only; train.py and the pod's summaries use it).

Usage: python lofo.py --data <dir> train dev
Writes <dir>/families.json (index -> family; pair_* screens are the family "pairs") and <dir>/<split>.family.bin
(uint8 per row of <split>.meta.jsonl). Real stock screens added as negatives (template real_*) are the family "real".
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

PAIRS = "pairs"
REAL = "real"
FPRS = [0.001, 0.005, 0.01]


def family_names() -> list[str]:
    from templates import families

    return sorted(families()) + [PAIRS, REAL]


def family_of(template: str, by_template: dict[str, str]) -> str:
    if template.startswith("pair_"):
        return PAIRS
    if template.startswith("real_"):
        return REAL
    return by_template[template]


def threshold_at(scores: np.ndarray, labels: np.ndarray, fpr: float) -> float:
    neg = np.sort(scores[labels == 0])[::-1]
    k = max(int(fpr * len(neg)), 1)
    return float(neg[k - 1]) + 1e-7


def auc(scores: np.ndarray, labels: np.ndarray) -> float:
    order = np.argsort(scores)
    ranks = np.empty(len(scores))
    ranks[order] = np.arange(1, len(scores) + 1)
    pos = labels == 1
    n1, n0 = pos.sum(), (~pos).sum()
    return float((ranks[pos].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))


def holdout_report(scores: np.ndarray, labels: np.ndarray, held: np.ndarray) -> dict:
    """The held-out family's AUC, and its recall and false-positive rate at thresholds set on the other families'
    dev rows (what the phone would see: the threshold is fixed before it meets a new kind of screen)."""
    s_in, y_in = scores[~held], labels[~held]
    s_out, y_out = scores[held], labels[held]
    ops = {}
    for fpr in FPRS:
        thr = threshold_at(s_in, y_in, fpr)
        ops[str(fpr)] = {"threshold": thr, "recall": float((s_out[y_out == 1] >= thr).mean()),
                         "fpr": float((s_out[y_out == 0] >= thr).mean())}
    return {"n": int(held.sum()), "positives": int((y_out == 1).sum()), "auc": auc(s_out, y_out), "at_in_fpr": ops}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("splits", nargs="+")
    a = ap.parse_args()
    from templates import load_all

    data = Path(a.data)
    names = family_names()
    index = {n: i for i, n in enumerate(names)}
    by_template = {t.name: t.family for t in load_all().values()}
    json.dump(names, open(data / "families.json", "w"))
    for split in a.splits:
        with open(data / f"{split}.meta.jsonl", encoding="utf-8") as fh:
            fam = np.array([index[family_of(json.loads(line)["template"], by_template)] for line in fh], np.uint8)
        fam.tofile(data / f"{split}.family.bin")
        counts = np.bincount(fam, minlength=len(names))
        print(split, {n: int(c) for n, c in zip(names, counts)})


if __name__ == "__main__":
    main()
