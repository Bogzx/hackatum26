"""One labelling rule applied to every generated screen, after the families: a clock time is not personal.

The floor keeps clock times readable and dates masked, so a DATE value that is only a clock time ("13:38",
"2:30 PM") loses its label, and a date with a time ("19.07.2026 12:01", "21.11. um 09:40") keeps the date part only.
TIME mirrors core's clock-time rule (clockEnd in core/src/masker.ts) plus the AM/PM word after it.

Usage: python relabel.py --in <gen.jsonl> --out <out.jsonl>
"""

from __future__ import annotations

import argparse
import json
import re

# core/src/masker.ts clockEnd: an hour of at most 23, two-digit minutes (and seconds), not touching a letter, digit
# or a joiner (".,:/-") before it or a letter, digit or ":" after it; core then shows the AM/PM word as is.
TIME = re.compile(r"(?<![\w.,:/\-])(?:[01]?[0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?(?![\w:])"
                  r"(?:\s(?:[AaPp]\.?[Mm]\.?)(?!\w))?")
# Day words left next to a time are not a date ("Today 13:38" -> nothing personal).
DAY_WORDS = {"today", "yesterday", "tomorrow", "tonight", "now", "heute", "gestern", "morgen", "jetzt", "dziś",
             "dzisiaj", "wczoraj", "jutro", "teraz"}
# What joins a date and its time; dropped with the time so the label ends on the date.
GLUE = re.compile(r"^[\s,·\-–—|/]*(?:(?:at|um|o|godz\.?|gegen|ab|from|von|bis|to|until)\b[\s,]*)?$", re.IGNORECASE)


def _trim(text: str, start: int, end: int) -> list[tuple[int, int]]:
    """The parts of text[start:end] left once every clock time (and the glue next to it) is taken out."""
    cuts = [(start + m.start(), start + m.end()) for m in TIME.finditer(text[start:end])]
    if not cuts:
        return [(start, end)]
    parts, at = [], start
    for a, b in cuts + [(end, end)]:
        parts.append((at, a))
        at = b
    out = []
    for a, b in parts:
        piece = text[a:b]
        # strip glue words and separators at both ends of the leftover
        while True:
            stripped = re.sub(r"^[\s,·\-–—|/]+|[\s,·\-–—|/]+$", "", piece)
            m = re.search(r"(?:^|\s)(at|um|o|godz\.?|gegen|ab|from|von|bis|to|until)$", stripped, re.IGNORECASE)
            if m:
                stripped = stripped[: m.start()]
            if stripped == piece:
                break
            piece = stripped
        if not piece or GLUE.match(piece) or not any(c.isalnum() for c in piece) or piece.lower() in DAY_WORDS:
            continue
        a2 = a + text[a:b].index(piece)
        out.append((a2, a2 + len(piece)))
    return out


def relabel(rec: dict) -> dict:
    """The record with every DATE value cut down to its date part; values that were only a clock time are gone."""
    texts = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
    values = []
    for v in rec["values"]:
        if v["type"] != "DATE":
            values.append(v)
            continue
        text = texts[v["node"]]
        # values count code points; the regexes work on str, which in Python is code points too
        for a, b in _trim(text, v["start"], v["end"]):
            values.append({**v, "start": a, "end": b})
    return {**rec, "values": values}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    n = dropped = 0
    with open(a.inp, encoding="utf-8") as fh, open(a.out, "w", encoding="utf-8") as out:
        for line in fh:
            if not line.strip():
                continue
            rec = json.loads(line)
            new = relabel(rec)
            dropped += len(rec["values"]) - len(new["values"])
            n += 1
            out.write(json.dumps(new, ensure_ascii=False) + "\n")
    print(f"{a.inp}: {n} screens, {dropped} clock-time labels dropped")


if __name__ == "__main__":
    main()
