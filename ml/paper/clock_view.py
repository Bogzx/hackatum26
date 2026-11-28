"""The scorer view "excluding clock-time-only DATE spans" of a labelled set (realdev, devhard, testset).

Since #337 the floor keeps clock times readable by design, so a gold DATE span that is only a clock time ("09:58")
is not a leak, and a date with a time ("21.11. 09:40") counts only its date part. This writes a copy of the set's
`nodes.jsonl` with every DATE span cut by exactly the rule generated screens get (`ml/model/py/relabel.py`:
`_trim`), and links `screens.jsonl`; the set's own files are not touched. Words of a removed span become
harmless words, as in relabelled training data. Score the view with `--dir <view dir>`.

  python -m paper.clock_view --set ../eval/devhard --out <view dir>
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "model" / "py"))
from relabel import _trim  # ml-model's rule, used as is


def _cp_index(text: str) -> tuple[list[int], list[int]]:
    """UTF-16 offset -> code-point offset and back, for one text (the scorer's spans count UTF-16 units)."""
    to_cp, to_u16, u = {}, [], 0
    for i, ch in enumerate(text):
        to_cp[u] = i
        to_u16.append(u)
        u += 2 if ord(ch) > 0xFFFF else 1
    to_cp[u] = len(text)
    to_u16.append(u)
    return to_cp, to_u16


def view_node(node: dict) -> tuple[dict, int, int]:
    """The node with its DATE spans cut to their date part; (node, spans removed, spans shortened)."""
    if not any(s["type"] == "DATE" for s in node["spans"]):
        return node, 0, 0
    text = node["text"]
    to_cp, to_u16 = _cp_index(text)
    spans, removed, shortened = [], 0, 0
    for s in node["spans"]:
        if s["type"] != "DATE":
            spans.append(s)
            continue
        parts = _trim(text, to_cp[s["start"]], to_cp[s["end"]])
        if not parts:
            removed += 1
        for a, b in parts:
            ua, ub = to_u16[a], to_u16[b]
            if (ua, ub) != (s["start"], s["end"]):
                shortened += 1
            spans.append({**s, "start": ua, "end": ub, "value": text[a:b]})
    return {**node, "spans": spans, "personal": bool(spans)}, removed, shortened


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", type=Path, required=True, help="set dir with nodes.jsonl and screens.jsonl")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    lines, removed, shortened = [], 0, 0
    for line in (args.set / "nodes.jsonl").read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        if rec.get("kind") == "node":
            rec, r, s = view_node(rec)
            removed += r
            shortened += s
        lines.append(json.dumps(rec, ensure_ascii=False))
    (args.out / "nodes.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
    screens = args.out / "screens.jsonl"
    if screens.exists() or screens.is_symlink():
        screens.unlink()
    os.symlink((args.set / "screens.jsonl").resolve(), screens)
    print(
        f"{args.set}: {removed} clock-time-only DATE spans removed, {shortened} DATE spans cut to their date part"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
