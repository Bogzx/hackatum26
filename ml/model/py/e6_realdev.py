"""realdev (a dev set) as an E6 split: keep the candidates of scored nodes only (as frozen_candidates.ts does) and label
each by the node's gold spans (personal when it overlaps one). Input: e6-ids-cli.ts run over realdev's screens.jsonl.

Usage: python e6_realdev.py --prefix <dir>/realdev-all --nodes eval/realdev/nodes.jsonl --out <dir>/realdev
"""

from __future__ import annotations

import argparse
import json

import numpy as np

SEQ = 64


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--prefix", required=True)
    ap.add_argument("--nodes", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    gold: dict[str, list[dict]] = {}
    with open(a.nodes, encoding="utf-8") as fh:
        for line in fh:
            n = json.loads(line)
            if n.get("kind") == "node":
                gold[n["id"]] = n["spans"]
    ids = np.fromfile(a.prefix + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
    blind = np.fromfile(a.prefix + ".blind.bin", dtype="<i4").reshape(-1, SEQ)
    cpos = np.fromfile(a.prefix + ".cpos.bin", dtype=np.uint8)
    with open(a.prefix + ".meta.jsonl", encoding="utf-8") as fh:
        meta = [json.loads(line) for line in fh]
    keep, labels, out_meta = [], [], []
    for i, m in enumerate(meta):
        key = f"{m['screen']}:{m['node']}"
        if key not in gold:
            continue
        hit = [s for s in gold[key] if s["start"] < m["end"] and m["start"] < s["end"]]
        keep.append(i)
        labels.append(1 if hit else 0)
        out_meta.append({**m, "type": hit[0]["type"] if hit else ""})
    k = np.array(keep, dtype=np.int64)
    ids[k].tofile(a.out + ".ids.bin")
    blind[k].tofile(a.out + ".blind.bin")
    cpos[k].tofile(a.out + ".cpos.bin")
    np.array(labels, dtype=np.uint8).tofile(a.out + ".labels.bin")
    with open(a.out + ".meta.jsonl", "w", encoding="utf-8") as fh:
        for m in out_meta:
            fh.write(json.dumps(m, ensure_ascii=False) + "\n")
    print(json.dumps({"candidates": len(k), "personal": int(sum(labels)), "of": len(meta)}))


if __name__ == "__main__":
    main()
