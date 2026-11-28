"""E2 summary: one CSV row per run (for the paper's figure) and a Markdown table of the mean and range over seeds.

Usage: python e2_summ.py <eval dir with k*-s*-{d1,a1}.json> <out.csv>   (prints the table)
"""

from __future__ import annotations

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

K_ORDER = ["1", "2", "4", "8", "12", "12g"]
COLS = ["arch", "k", "seed", "families", "distinct_rows", "in_auc", "held_auc", "held_auc_family_mean",
        "held_recall_fpr1", "held_fpr_fpr1", "held_recall_fpr01", "realdev_auc", "realdev_recall_fpr1",
        "realdev_fpr_fpr1", "realdev_pos", "realdev_n"]


def row(e: dict) -> dict:
    return {"arch": e["arch"], "k": e["k"], "seed": e["seed"], "families": "+".join(e["families"]),
            "distinct_rows": e["distinct_rows"], "in_auc": e["in_auc"], "held_auc": e["held_auc"],
            "held_auc_family_mean": e["held_auc_family_mean"],
            "held_recall_fpr1": e["held_at_in_fpr"]["0.01"]["recall"],
            "held_fpr_fpr1": e["held_at_in_fpr"]["0.01"]["fpr"],
            "held_recall_fpr01": e["held_at_in_fpr"]["0.001"]["recall"],
            "realdev_auc": e["realdev"]["auc"], "realdev_recall_fpr1": e["realdev"]["at_in_fpr"]["0.01"]["recall"],
            "realdev_fpr_fpr1": e["realdev"]["at_in_fpr"]["0.01"]["fpr"], "realdev_pos": e["realdev"]["positives"],
            "realdev_n": e["realdev"]["n"]}


def main() -> None:
    rows = [row(json.load(open(p))) for p in sorted(Path(sys.argv[1]).glob("k*-s*-*.json"))]
    with open(sys.argv[2], "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for r in rows:
        groups[(r["arch"], r["k"])].append(r)
    show = [("in_auc", "AUC trained families"), ("held_auc", "AUC held-out families"),
            ("held_recall_fpr1", "held-out recall @ in-FPR 1%"), ("held_fpr_fpr1", "held-out FPR @ in-FPR 1%"),
            ("realdev_fpr_fpr1", "realdev FPR @ in-FPR 1%"), ("realdev_recall_fpr1", "realdev recall (of 9)"),
            ("realdev_auc", "realdev AUC")]
    print("| model | k families | seeds | " + " | ".join(h for _, h in show) + " |")
    print("|---|---|---|" + "---|" * len(show))
    for arch in ["D1", "A1"]:
        for k in K_ORDER:
            g = groups.get((arch, k), [])
            if not g:
                continue
            cells = []
            for key, _ in show:
                v = [r[key] for r in g]
                cells.append(f"{sum(v) / len(v):.3f} [{min(v):.3f}, {max(v):.3f}]" if len(v) > 1 else f"{v[0]:.3f}")
            label = "12 + grammar" if k == "12g" else k
            print(f"| {arch} | {label} | {len(g)} | " + " | ".join(cells) + " |")


if __name__ == "__main__":
    main()
