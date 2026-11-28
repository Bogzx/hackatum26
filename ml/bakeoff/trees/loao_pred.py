"""One realdev prediction file for leave-one-app-out: each held-out app's screens from the model trained without
that app, every other screen from the model trained with everything.

Usage: python loao_pred.py --screens <realdev screens.jsonl> --all <pred> --fold <bundle>=<pred> [...] --out <pred>
"""

from __future__ import annotations

import argparse
import json


def merge(app_of: dict[str, str], base: list[dict], folds: dict[str, list[dict]]) -> list[dict]:
    app = lambda rec: app_of[rec["id"].rsplit(":", 1)[0]]
    out = [r for r in base if app(r) not in folds]
    for bundle, preds in folds.items():
        mine = [r for r in preds if app(r) == bundle]
        want = {r["id"] for r in base if app(r) == bundle}
        assert {r["id"] for r in mine} == want and want, f"{bundle}: fold and base cover different nodes"
        out += mine
    return out


def read(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--screens", required=True)
    ap.add_argument("--all", required=True)
    ap.add_argument("--fold", action="append", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    app_of = {r["screen"]: r["raw"]["app"] for r in read(a.screens) if "raw" in r}
    folds = {k: read(v) for k, v in (f.split("=", 1) for f in a.fold)}
    with open(a.out, "w", encoding="utf-8") as fh:
        for r in merge(app_of, read(a.all), folds):
            fh.write(json.dumps(r) + "\n")


if __name__ == "__main__":
    main()
