"""Leaks of floor + model at several over-masking budgets, from eval's own scorer (eval/src/testset/cli.ts).

  python ml/formula/curve.py --dir <set dir> --budgets 1020,1070,1120 --pred <name>=<file> [--pred ...]
      [--column "excl. clock times"] [--out <csv>]

The scorer is run once per budget from eval/ (npm ci done there). For each prediction file this reads its
"floor + <name> ... (matched)" row; "none (matched)" means no threshold keeps the system within the budget.
Prints and writes CSV rows: name, budget, leaked, total.
"""

from __future__ import annotations

import argparse
import csv
import re
import subprocess
import sys
from pathlib import Path

EVAL = Path(__file__).resolve().parents[2] / "eval"


def run(dir_: str, budget: int, preds: list[str]) -> str:
    cmd = ["npx", "tsx", "src/testset/cli.ts", "--dir", dir_, "--budget", str(budget)]
    for p in preds:
        cmd += ["--pred", p]
    return subprocess.run(cmd, cwd=EVAL, check=True, capture_output=True, text=True).stdout


def parse(out: str, column: str) -> dict[str, tuple[int, int] | None]:
    lines = out.splitlines()
    head = next(line for line in lines if line.startswith("system"))
    cols = [c for c in re.split(r"\s{2,}", head.strip())]
    j = cols.index(column)
    rows: dict[str, tuple[int, int] | None] = {}
    for line in lines:
        cells = re.split(r"\s{2,}", line.strip())
        if len(cells) != len(cols):
            continue
        if cells[0] == "floor (today)":
            rows["floor"] = tuple(int(x) for x in cells[j].split("/"))  # type: ignore[assignment]
        elif cells[0].startswith("floor + ") and "(matched)" in cells[1]:
            name = cells[0][len("floor + ") :]
            rows[name] = None if cells[1].startswith("none") else tuple(int(x) for x in cells[j].split("/"))  # type: ignore[assignment]
    return rows


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--budgets", required=True)
    ap.add_argument("--pred", action="append", default=[])
    ap.add_argument("--column", default="excl. clock times")
    ap.add_argument("--out")
    a = ap.parse_args()
    table = []
    for b in [int(x) for x in a.budgets.split(",")]:
        for name, v in parse(run(a.dir, b, a.pred), a.column).items():
            table.append([name, b, "" if v is None else v[0], "" if v is None else v[1]])
    w = csv.writer(sys.stdout)
    w.writerow(["name", "budget", "leaked", "total"])
    w.writerows(table)
    if a.out:
        with open(a.out, "w", newline="", encoding="utf-8") as fh:
            c = csv.writer(fh)
            c.writerow(["name", "budget", "leaked", "total"])
            c.writerows(table)


if __name__ == "__main__":
    main()
