"""Per arm and size, the scoreboard's numbers over seeds (reads out/<run>/score.txt and metrics.json).

Usage: python3 summarize.py out/<run>...
"""

import json
import re
import statistics
import sys
from collections import defaultdict
from pathlib import Path

COLS = {"pairs": 4, "rd": 5, "rd_all": 6, "names": 7, "loao": 10, "devhard": 12, "auc": 14}


def first_number(cell: str) -> float:
    return float(re.match(r"[0-9.]+", cell).group())


groups: dict[str, list[dict]] = defaultdict(list)
for run in map(Path, sys.argv[1:]):
    lines = (run / "score.txt").read_text().splitlines()
    cells = [c.strip() for c in [x for x in lines if x.startswith(f"| {run.name} ")][0].split("|")][1:]
    head = [c.strip() for c in [x for x in lines if x.startswith("| system ")][0].split("|")][1:]
    at = {h: c for h, c in zip(head, cells)}

    def col(start: str) -> str:
        return next(c for h, c in at.items() if h.startswith(start))

    m = json.load(open(run / "metrics.json"))
    row = {
        "pairs": first_number(col("devpairs")), "rd": col("realdev leaked, excl"), "rd_all": col("realdev leaked, all"),
        "names": col("word-names"), "loao": col("LOAO leaked"), "devhard": first_number(col("devhard recall % excl")),
        "auc": None if col("held-out") == "-" else first_number(col("held-out")), "rec": 100 * m["ops"]["0.001"]["recall"],
    }
    groups[re.sub(r"-s(\d)$", "", run.name)].append(row)
for name, rows in groups.items():
    def mean(k: str) -> str:
        xs = [r[k] for r in rows if r[k] is not None]
        return "-" if not xs else f"{statistics.fmean(xs):.4f} [{min(xs):.4f}-{max(xs):.4f}]" if k == "auc" else \
            f"{statistics.fmean(xs):.1f} [{min(xs):.1f}-{max(xs):.1f}]"

    leaks = " ".join(f"{r['rd']}|{r['names']}|loao {r['loao']}" for r in rows)
    print(f"{name} ({len(rows)}): pairs {mean('pairs')}; devhard {mean('devhard')}; held-out {mean('auc')}; "
          f"rec@0.1% {mean('rec')}; realdev {leaks}")
