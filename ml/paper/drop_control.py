"""Copies prediction files with every span on a control-label node removed, so a baseline is scored on the
nodes the phone actually asks a detector about (core's `controlLabels`; scripts/ml/frozen_candidates.ts does the
same for the phone model). The `.meta.json` next to each file is copied with a note.

  python -m paper.drop_control --control <control.txt> --src <pred dir> --dst <dir>
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def drop(lines: list[str], control: set[str]) -> tuple[list[str], int]:
    out, dropped = [], 0
    for line in lines:
        if not line.strip():
            continue
        rec = json.loads(line)
        if rec["id"] in control and rec.get("spans"):
            dropped += len(rec["spans"])
            rec = {**rec, "spans": []}
        out.append(json.dumps(rec, ensure_ascii=False))
    return out, dropped


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--control", type=Path, required=True)
    ap.add_argument("--src", type=Path, required=True)
    ap.add_argument("--dst", type=Path, required=True)
    args = ap.parse_args(argv)
    control = set(args.control.read_text(encoding="utf-8").split())
    args.dst.mkdir(parents=True, exist_ok=True)
    for f in sorted(args.src.glob("*.jsonl")):
        lines, dropped = drop(f.read_text(encoding="utf-8").splitlines(), control)
        (args.dst / f.name).write_text("\n".join(lines) + "\n", encoding="utf-8")
        meta = f.with_suffix(".meta.json")
        if meta.exists():
            m = json.loads(meta.read_text(encoding="utf-8"))
            m["notes"] = (m.get("notes", "") + "; control-label nodes left out").lstrip("; ")
            (args.dst / meta.name).write_text(json.dumps(m, indent=1) + "\n", encoding="utf-8")
        print(f"{f.name}: {dropped} spans on control-label nodes dropped")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
