"""One table over gbdt.py runs: size, synthetic dev, the five held-out families, and each left-out stock app's own
generated family (AUC, and recall / false-positive rate at the threshold that gives 0.1% on the families the model
did see: what a phone with a fixed threshold meets).

Usage: python summ.py <runs dir> <config> ...
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

APPS = ["store", "settings", "files", "contacts"]


def read(runs: Path, name: str) -> dict | None:
    path = runs / name / "metrics.json"
    return json.loads(path.read_text()) if path.exists() else None


def holdout(m: dict | None) -> str:
    if m is None:
        return "-"
    o = m["holdout"]["at_in_fpr"]["0.001"]
    return f"{m['holdout']['auc']:.4f} ({100 * o['recall']:.1f} / {100 * o['fpr']:.2f})"


def main() -> None:
    runs = Path(sys.argv[1])
    print("| config | trees | bytes | dev recall at 0.1% FPR | held-out 5: AUC (recall / FPR %) | "
          + " | ".join(f"no-{a}" for a in APPS) + " |")
    print("|---" * (5 + len(APPS)) + "|")
    for c in sys.argv[2:]:
        m = read(runs, f"{c}-all")
        if m is None:
            continue
        cells = [c, str(m["trees"]), str(m["bytes"]), f"{100 * m['dev_at_fpr']['0.001']['recall']:.1f}",
                 holdout(read(runs, f"{c}-held5"))]
        cells += [holdout(read(runs, f"{c}-no-{a}")) for a in APPS]
        print("| " + " | ".join(cells) + " |")


if __name__ == "__main__":
    main()
