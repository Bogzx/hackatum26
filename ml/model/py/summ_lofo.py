"""Summarise a leave-one-family-out run directory (D2 from train_d2.py or D1 from train.py): one row per held-out
family and the mean over families (the selection number). Usage: python summ_lofo.py <runs/name> [...]"""

import json
import sys
from pathlib import Path

FPRS = ["0.001", "0.01", "0.05"]


def row(m: dict) -> tuple[float, list[float], float | None]:
    if "dev_auc" in m:  # D1 (train.py)
        return m["dev_auc"], [m["operating_points"][f]["recall"] for f in FPRS], m["pairs"]["S"]["acc"]
    dev = next(v for k, v in m.items() if isinstance(v, dict) and "auc" in v and "ops" in v)
    return dev["auc"], [dev["ops"][f]["recall"] for f in FPRS], m["pairs"]["S"]["acc"]


for arg in sys.argv[1:]:
    rows = {}
    for p in sorted(Path(arg).glob("*/metrics.json")):
        rows[p.parent.name] = row(json.load(open(p)))
    print(f"## {arg} ({len(rows)} families)")
    print("| held-out family | AUC | recall @ FPR 0.1% / 1% / 5% | devpairs S |")
    print("|---|---|---|---|")
    for f, (a, r, s) in rows.items():
        print(f"| {f} | {a:.4f} | {' / '.join(f'{100 * x:.0f}%' for x in r)} | {100 * s:.1f} |")
    if rows:
        n = len(rows)
        ma = sum(v[0] for v in rows.values()) / n
        mr = [sum(v[1][i] for v in rows.values()) / n for i in range(3)]
        ms = sum(v[2] for v in rows.values()) / n
        print(f"| **mean** | **{ma:.4f}** | **{' / '.join(f'{100 * x:.1f}%' for x in mr)}** | {100 * ms:.1f} |")
