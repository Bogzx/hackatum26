"""Writes paper/data/formula.csv for the House Rules rule's figure, from the committed development results.

Inputs (from ml/formula/results/, made by ml/formula/fit.py and ml/formula/curve.py on devhard, E6 run
F-e6-full-v1-s0; commands in ml/formula/RESULTS.md):
  * fit-devhard.json: the pre-registered fit (omega = 2), each beta_kappa with its 95% bootstrap interval;
  * fit-devhard-onebeta.json: the same fit with one beta for every slot kind (omega = 0);
  * devhard-loao-curve.csv: values leaked (excl. clock times) at five over-masking budgets, leave-one-app-out.

  python paper/data/make_formula.py

Rows: `beta,<kind>,,<value>,<low>,<high>`, `onebeta,all,,<value>,,`, `curve,<system>,<budget>,<leaked>,,` and
`meta,total,,<values>,,`. Values are rounded to two decimals, as the paper prints them.
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / "ml/formula/results"
OUT = ROOT / "paper/data/formula.csv"
KINDS = ["input", "prose", "row", "static"]
# Curve rows: the grid's names for the four systems drawn.
SYSTEMS = {"floor": "floor", "e6": "e6", "w0-e0-noff": "onebeta", "w2-e0-noff": "rule"}


def r2(x: float) -> str:
    return f"{x:.2f}"


def main() -> None:
    fit = json.loads((RESULTS / "fit-devhard.json").read_text())
    one = json.loads((RESULTS / "fit-devhard-onebeta.json").read_text())
    rows = [["kind", "key", "x", "y", "low", "high"]]
    for k in KINDS:
        lo, hi = fit["beta_ci95"][k]
        rows.append(["beta", k, "", r2(fit["fit"]["beta"][k]), r2(lo), r2(hi)])
    rows.append(["onebeta", "all", "", r2(one["fit"]["beta_bar"]), "", ""])
    total = None
    with open(RESULTS / "devhard-loao-curve.csv", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if r["name"] in SYSTEMS:
                rows.append(["curve", SYSTEMS[r["name"]], r["budget"], r["leaked"], "", ""])
                total = r["total"]
    rows.append(["meta", "total", "", total, "", ""])
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        csv.writer(fh, lineterminator="\n").writerows(rows)
    print(f"wrote {OUT}: {len(rows) - 1} rows")


if __name__ == "__main__":
    main()
