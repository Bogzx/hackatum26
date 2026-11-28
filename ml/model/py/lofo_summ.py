"""Leave-one-family-out table: per held-out family and the mean over families, each config's held-out AUC and its
recall and FPR at the other families' FPR-0.1% threshold, plus the max(D1, A1) combination of a fold's two runs.

Usage: python lofo_summ.py --data <dir> --runs <runs dir> --prefix lofo9 --configs d1sd,a1 [--combine d1sd,a1]
Runs are <runs>/<prefix>-<family>-<config>/ (metrics.json with "holdout", dev-scores.npy).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import lofo
import numpy as np


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--runs", required=True)
    ap.add_argument("--prefix", required=True)
    ap.add_argument("--configs", required=True)
    ap.add_argument("--combine", default="")
    ap.add_argument("--fpr", default="0.001")
    a = ap.parse_args()
    data, runs = Path(a.data), Path(a.runs)
    names = json.load(open(data / "families.json"))
    dv_y = np.fromfile(data / "dev.labels.bin", dtype=np.uint8)
    dv_fam = np.fromfile(data / "dev.family.bin", dtype=np.uint8)
    configs = a.configs.split(",")
    cols = configs + (["max(" + a.combine + ")"] if a.combine else [])
    table: dict[str, dict[str, dict]] = {}
    for fid, fam in enumerate(names):
        row = {}
        for c in configs:
            m = runs / f"{a.prefix}-{fam}-{c}" / "metrics.json"
            if m.exists() and "holdout" in (mm := json.load(open(m))):
                row[c] = mm["holdout"]
        if a.combine:
            x, y = a.combine.split(",")
            px, py = (runs / f"{a.prefix}-{fam}-{c}" / "dev-scores.npy" for c in (x, y))
            if px.exists() and py.exists():
                s = np.maximum(np.load(px), np.load(py))
                row[cols[-1]] = lofo.holdout_report(s, dv_y, dv_fam == fid)
        if row:
            table[fam] = row
    print(f"{'family':10s} " + " ".join(f"{c:>26s}" for c in cols) + f"   (auc / recall / fpr at in-family fpr {a.fpr})")
    for fam, row in table.items():
        cells = []
        for c in cols:
            r = row.get(c)
            cells.append(f"{r['auc']:.4f} {r['at_in_fpr'][a.fpr]['recall']:.3f} {r['at_in_fpr'][a.fpr]['fpr']:.4f}"
                         if r else "-")
        print(f"{fam:10s} " + " ".join(f"{x:>26s}" for x in cells))
    means = []
    for c in cols:
        rs = [row[c] for row in table.values() if c in row]
        means.append(f"{np.mean([r['auc'] for r in rs]):.4f} {np.mean([r['at_in_fpr'][a.fpr]['recall'] for r in rs]):.3f} "
                     f"{np.mean([r['at_in_fpr'][a.fpr]['fpr'] for r in rs]):.4f} n={len(rs)}" if rs else "-")
    print(f"{'MEAN':10s} " + " ".join(f"{x:>26s}" for x in means))


if __name__ == "__main__":
    main()
