"""Writes paper/data/prior.csv for figure 7 (the word prior pi(w)).

Inputs:
  * a prior table built by ml/model/py/prior/build_pi.py (v1: `uvx --from wordfreq==3.1.1 python
    ml/model/py/prior/build_pi.py --out <dir>`, deterministic from pinned downloads; the table is not committed
    because p_word comes from wordfreq's CC BY-SA 4.0 data, so this file keeps only bin counts and a few words);
  * core/data/name_counts.tsv (Wikidata, CC0): for each word, the largest number of people with it as a given or
    family name. It is not an input of pi, so it splits the table into names and other words independently.

  python paper/data/make_prior.py --table <dir>/pi.json [--out paper/data/prior.csv]

Rows: `bin,<group>,<lo>,<hi>,<count>` (pi histogram per group, bins of BIN) and `word,<word>,<pi>,<people>,` for the
annotated examples, plus `meta` rows with the table's sha256 and size.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BIN = 0.5
LO, HI = -13.0, 5.0
NAME_MIN = 100  # "a name": at least this many people on Wikidata carry the word as a given or family name
EXAMPLES = ["the", "save", "settings", "market", "sky", "corner", "gold", "cancel", "hope", "ringer", "grant", "terry"]


def name_counts() -> dict[str, int]:
    out: dict[str, int] = {}
    with open(ROOT / "core/data/name_counts.tsv", encoding="utf-8") as fh:
        for line in fh:
            if line.startswith("#"):
                continue
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 2 and parts[1].isdigit():
                out[parts[0].lower()] = int(parts[1])
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--table", required=True)
    ap.add_argument("--out", default=str(ROOT / "paper/data/prior.csv"))
    a = ap.parse_args()
    raw = Path(a.table).read_bytes()
    table = json.loads(raw)
    people = name_counts()
    nbins = int(round((HI - LO) / BIN))
    hist = {"name": [0] * nbins, "other": [0] * nbins}
    for w, v in table.items():
        v = v[0] if isinstance(v, list) else v
        g = "name" if people.get(w, 0) >= NAME_MIN else "other"
        i = min(nbins - 1, max(0, math.floor((v - LO) / BIN)))
        hist[g][i] += 1
    with open(a.out, "w", newline="", encoding="utf-8") as fh:
        c = csv.writer(fh)
        c.writerow(["kind", "key", "a", "b", "c"])
        c.writerow(["meta", "table_sha256", hashlib.sha256(raw).hexdigest(), "", ""])
        c.writerow(["meta", "words", len(table), "", ""])
        c.writerow(["meta", "name_min", NAME_MIN, "", ""])
        for g, counts in hist.items():
            for i, n in enumerate(counts):
                c.writerow(["bin", g, LO + i * BIN, LO + (i + 1) * BIN, n])
        for w in EXAMPLES:
            v = table[w]
            c.writerow(["word", w, v[0] if isinstance(v, list) else v, people.get(w, 0), ""])
    print(f"wrote {a.out}: {len(table)} words, {sum(hist['name'])} names (>= {NAME_MIN} people)")


if __name__ == "__main__":
    main()
