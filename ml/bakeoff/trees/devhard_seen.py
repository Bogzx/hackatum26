"""Does devhard recall rest on values the training data already holds? Splits devhard's gold values by whether the
exact value is a labelled value in any training screen, and gives each system's recall (floor aside: model score at
or above its threshold on any candidate of the span) on both halves.

Usage: python devhard_seen.py --train '<shards glob>' --nodes <devhard nodes.jsonl> <name>=<pred.jsonl>@<threshold> ...
Only values the model was asked about (a candidate overlaps the span) are counted.
"""

from __future__ import annotations

import argparse
import glob
import json
from multiprocessing import Pool


def values_of(path: str) -> set[str]:
    out = set()
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            rec = json.loads(line)
            if "raw" not in rec:
                continue
            text = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
            for v in rec.get("values", []):
                out.add(text[v["node"]][v["start"]:v["end"]].lower())
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--train", required=True)
    ap.add_argument("--nodes", required=True)
    ap.add_argument("systems", nargs="+")
    a = ap.parse_args()
    with Pool(24) as pool:
        seen = set().union(*pool.map(values_of, sorted(glob.glob(a.train))))
    gold = []
    with open(a.nodes, encoding="utf-8") as fh:
        for r in map(json.loads, fh):
            if r.get("kind") == "node":
                for s in r["spans"]:
                    # spans are UTF-16 offsets; predictions are code points
                    u = r["text"].encode("utf-16-le")
                    value = u[2 * s["start"]:2 * s["end"]].decode("utf-16-le")
                    start = len(u[:2 * s["start"]].decode("utf-16-le"))
                    gold.append((r["id"], start, start + len(value), value, s["type"]))
    print("| system | NAME/ORG seen in training: caught | NAME/ORG not in training: caught |")
    print("|---|---|---|")
    for spec in a.systems:
        name, rest = spec.split("=", 1)
        path, threshold = rest.rsplit("@", 1)
        with open(path, encoding="utf-8") as fh:
            pred = {r["id"]: r["spans"] for r in map(json.loads, fh)}
        tally = {True: [0, 0], False: [0, 0]}
        for node, start, end, value, kind in gold:
            asked = [p for p in pred.get(node, []) if p["start"] < end and start < p["end"]]
            if kind not in ("NAME", "ORG") or not asked:
                continue
            side = tally[value.lower() in seen]
            side[0] += any(p["score"] >= float(threshold) for p in asked)
            side[1] += 1
        cell = lambda c: f"{c[0]}/{c[1]} ({100 * c[0] / max(c[1], 1):.1f}%)"
        print(f"| {name} | {cell(tally[True])} | {cell(tally[False])} |")


if __name__ == "__main__":
    main()
