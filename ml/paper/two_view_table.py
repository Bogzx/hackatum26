"""Markdown table of `realdev:score` / `testset:score` outputs in two views: PRIMARY "excluding clock-time-only
DATE spans" (the set scored through `paper.clock_view`) and "all types" next to it, each at the floor's harmless
budget and at floor + 17 (the scoring rule set before R2).

  python -m paper.two_view_table --noclock <out at floor budget> <out at floor+17> \\
      --all <out at floor budget> <out at floor+17>

Each output is one scorer run with every `--pred` and `--types <subset>` (the subset column is reported too).
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROW = re.compile(
    r"^(?P<floor>floor \+ )?(?P<name>\S+)(?P<alone> alone)?\s+(?P<t>\S+)(?P<matched> \(matched\))?\s+"
    r"(?P<cells>(?:\d+/\d+\s+)+)"
)
FLOOR = re.compile(r"^floor \(today\)\s+-\s+(?P<cells>(?:\d+/\d+\s+)+)")


def parse(path: Path) -> tuple[dict, dict]:
    """(floor cells, {(name, 'alone'|'floor', 'matched'|'fixed'): (threshold, cells)}); cells = 'k/n' strings:
    values, subset, nodes, word-names, harmless."""
    floor, rows = {}, {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if m := FLOOR.match(line):
            floor = m.group("cells").split()
        elif (m := ROW.match(line)) and m.group("name") != "(today)":
            key = (
                m.group("name"),
                "floor" if m.group("floor") else "alone",
                "matched" if m.group("matched") else "fixed",
            )
            rows[key] = (m.group("t"), m.group("cells").split())
    if len(floor) != 5:
        raise ValueError(
            f"{path}: expected 5 columns (values, subset, nodes, names, harmless); run with --types"
        )
    return floor, rows


def cell(c: list[str], harmless: bool = True) -> str:
    out = f"{c[0]} / {c[1]} / {c[3]}"
    return out + (f" / {c[4].split('/')[0]}" if harmless else "")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--noclock", type=Path, nargs=2, required=True)
    ap.add_argument("--all", type=Path, nargs=2, required=True)
    args = ap.parse_args(argv)
    (f0, nb), (_, n17) = parse(args.noclock[0]), parse(args.noclock[1])
    (a0, ab), (_, a17) = parse(args.all[0]), parse(args.all[1])
    budget = int(f0[4].split("/")[0])
    print(
        f"Floor, excluding clock-time-only DATE spans: {cell(f0)} (leaked / subset / word-names / harmless hidden "
        f"of {f0[4].split('/')[1]}). All types: {cell(a0)}. Budgets: the floor's {budget} and {budget + 17}.\n"
    )
    print(
        "| run | alone at floor budget, excl. clock: leaked / subset / names / hidden "
        f"| floor+model at {budget}, excl. clock: leaked / subset / names / hidden | threshold "
        f"| floor+model at {budget + 17}, excl. clock | floor+model at {budget}, all types | floor+model at "
        f"{budget + 17}, all types |"
    )
    print("|---|---|---|---|---|---|---|")
    for name in sorted({k[0] for k in nb}):
        t, c = nb[(name, "floor", "matched")]
        print(
            f"| {name} | {cell(nb[(name, 'alone', 'matched')][1])} | {cell(c)} | {t} "
            f"| {cell(n17[(name, 'floor', 'matched')][1])} | {cell(ab[(name, 'floor', 'matched')][1])} "
            f"| {cell(a17[(name, 'floor', 'matched')][1])} |"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
